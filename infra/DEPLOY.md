# Deploy do Baixômetro na Oracle Cloud Always Free

Roteiro de produção com custo zero: VM ARM (Ampere), Ubuntu, Docker Compose,
HTTPS via Caddy com hostname `sslip.io` (sem domínio próprio), backup diário no
Cloudflare R2 e monitoramento no UptimeRobot.

> Este documento prepara o deploy. A conta Oracle e a execução na VM são do
> Adley. Nada aqui gera cobrança: o ambiente fica dentro do Always Free.

## 1. Provisionar a VM (console Oracle)

1. Compute > Instances > Create instance.
2. Image: **Canonical Ubuntu 24.04** (aarch64).
3. Shape: **VM.Standard.A1.Flex**, **2 OCPU** e **12 GB** (limite Always Free).
4. Boot volume: 50 GB (Always Free permite até 200 GB no total).
5. Baixe a chave SSH e guarde o IP público.
6. Networking > VCN > Security List > Add Ingress Rules:
   - `0.0.0.0/0` TCP `22`
   - `0.0.0.0/0` TCP `80`
   - `0.0.0.0/0` TCP `443`

Na VM, libere as portas também no firewall do Ubuntu (imagens Oracle vêm com
iptables restritivo):

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

## 2. Preparar a máquina

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git rclone

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo tee /etc/apt/keyrings/docker.asc >/dev/null
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
```

Saia e entre de novo na sessão SSH para valer o grupo `docker`.

Como 12 GB de RAM divididos com o build em ARM podem apertar, crie 2 GB de swap:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 3. Subir o projeto

```bash
sudo mkdir -p /opt && cd /opt
sudo git clone https://github.com/AdleyRodrigues/Baixometro.git baixometro
cd baixometro/infra
sudo cp .env.production.example .env
openssl rand -hex 32   # use a saída em JWT_SECRET
sudo nano .env         # APP_DOMAIN, senhas e APP_ORIGIN (ACME_EMAIL e opcional)
```

`APP_DOMAIN` é `<IP_PUBLICO>.sslip.io` (o sslip.io resolve esse nome para o IP do
próprio nome, sem precisar de DNS). Exemplo: `140.238.10.20.sslip.io`.

Build e subida (o build roda nativo em aarch64 na própria VM):

```bash
cd /opt/baixometro/infra
sudo docker compose --env-file .env -f docker-compose.prod.yml build
sudo docker compose --env-file .env -f docker-compose.prod.yml up -d
```

Na primeira subida, a API aplica sozinha as migrações em `infra/migrations`
(banco vazio vira banco com o esquema completo). Acompanhe com
`sudo docker logs -f baixometro-api-prod` até aparecer o servidor ouvindo na
porta 3000.

Confirme que a imagem saiu arm64:

```bash
sudo docker image inspect baixometro-prod-api --format '{{.Architecture}}'
# esperado: arm64
```

Alternativa quando o build for feito fora da VM (x86):

```bash
docker buildx build --platform linux/arm64 -f infra/docker/Dockerfile.api.prod -t ghcr.io/<usuario>/baixometro-api:arm64 .
docker buildx build --platform linux/arm64 -f infra/docker/Dockerfile.web.prod --build-arg VITE_API_URL=/api -t ghcr.io/<usuario>/baixometro-web:arm64 .
# docker push das duas e, na VM, apontar o compose para essas imagens.
```

## 4. HTTPS e CORS

- O Caddy pede o certificado sozinho assim que o nome `APP_DOMAIN` responde
  pelas portas 80/443. Acompanhe com `sudo docker logs -f baixometro-caddy`.
- `APP_ORIGIN` no `.env` deve listar só `https://<APP_DOMAIN>`.
  Sem essa variável a API volta ao modo permissivo (apenas desenvolvimento).
  O nome antigo `CORS_ALLOWED_ORIGINS` continua aceito como reserva.
- A câmera exige HTTPS: abra o app pelo hostname `sslip.io`, nunca pelo IP.

## 5. Backup diário no Cloudflare R2

Crie um bucket privado no R2 (10 GB grátis) e um token S3 com permissão de
escrita nesse bucket. Depois, na VM:

```bash
sudo mkdir -p /etc/baixometro
sudo tee /etc/baixometro/backup.env >/dev/null <<'EOF'
R2_ACCOUNT_ID=seu_account_id
R2_ACCESS_KEY_ID=seu_access_key
R2_SECRET_ACCESS_KEY=seu_secret_key
R2_BUCKET=baixometro-backups
LOCAL_RETENTION_DAYS=7
REMOTE_RETENTION_DAYS=30
EOF
sudo chmod 600 /etc/baixometro/backup.env
sudo chmod +x /opt/baixometro/infra/scripts/backup-postgres.sh
sudo /opt/baixometro/infra/scripts/backup-postgres.sh   # teste manual
```

O envio externo é opcional: sem as chaves R2, o script faz só o backup local e
avisa. Para desligar de propósito, use `OFF_SITE_ENABLED=0` no
`/etc/baixometro/backup.env`.

Agende no cron do root:

```bash
sudo crontab -e
# 15 3 * * * /opt/baixometro/infra/scripts/backup-postgres.sh >> /var/log/baixometro-backup.log 2>&1
```

Restaurar um backup:

```bash
sudo docker compose --env-file /opt/baixometro/infra/.env -f /opt/baixometro/infra/docker-compose.prod.yml \
  exec -T postgres pg_restore -U baixometro -d baixometro --clean --if-exists \
  < /var/backups/baixometro/baixometro-AAAAMMDDTHHMMSSZ.dump
```

Testar a restauração sem tocar no banco real (usa um Postgres descartável):

```bash
sudo chmod +x /opt/baixometro/infra/scripts/restore-test.sh
sudo /opt/baixometro/infra/scripts/restore-test.sh \
  /var/backups/baixometro/baixometro-AAAAMMDDTHHMMSSZ.dump
# esperado: lista das 9 tabelas, contagens e "OK: backup restaura em banco separado"
```

## 6. Monitoramento

No UptimeRobot (plano grátis), crie um monitor HTTPS:

- URL: `https://<APP_DOMAIN>/health`
- Intervalo: 5 minutos
- Alerta: e-mail do Adley

A resposta esperada é `{"status":"ok","database":"connected"}`.

## 7. Smoke test depois de subir

```bash
IP=203.0.113.10
HOST="https://${IP}.sslip.io"

curl -fsS "${HOST}/health"
curl -fsS -o /dev/null -w '%{http_code}\n' "${HOST}/"
curl -fsS "${HOST}/api/public/cities" | head -c 300
curl -fsS -o /dev/null -w '%{http_code}\n' "${HOST}/api/receipts"   # espera 401

# CORS: origem estranha não deve receber Access-Control-Allow-Origin
curl -si -X OPTIONS "${HOST}/api/health" \
  -H 'Origin: https://exemplo-invasor.test' \
  -H 'Access-Control-Request-Method: GET' | grep -i access-control || echo 'sem CORS para origem estranha'
```

No navegador, pelo hostname HTTPS:

1. Home carrega o radar de Fortaleza e os preços da comunidade.
2. Criar conta, entrar e sair.
3. `/receipts/new`: "Escanear Nota" pede permissão da câmera (prova que o HTTPS vale).
4. Salvar uma nota manual de teste e conferir em `/receipts`.
5. `/settings/categories` sem sessão mostra o convite, sem botões de edição.

## 8. Atualizar depois

```bash
cd /opt/baixometro
sudo git pull
cd infra
sudo docker compose --env-file .env -f docker-compose.prod.yml build api web
sudo docker compose --env-file .env -f docker-compose.prod.yml up -d
sudo docker image prune -f
```

## 9. Problemas comuns

| Sintoma | Causa provável | Correção |
|---|---|---|
| Caddy sem certificado | portas 80/443 fechadas na Security List ou no iptables | revisar os passos 1 e `sudo docker logs baixometro-caddy` |
| `/health` responde 503 | Postgres ainda subindo ou senha divergente de `DATABASE_URL` | `sudo docker logs baixometro-api-prod` |
| Navegador bloqueia câmera | acesso pelo IP em vez do hostname | usar `https://<APP_DOMAIN>` |
| CORS bloqueando o app | `APP_ORIGIN` sem o hostname público | ajustar `.env` e `up -d` de novo |
| Build sem memória | 12 GB divididos com Postgres e Caddy | swap de 2 GB (passo 2) |
