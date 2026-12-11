# Descrição da mudança

<!-- Explique de forma clara o que este Pull Request altera e por quê. -->

## Tipo de mudança

<!-- Marque com um "x" a opção que melhor descreve esta alteração. -->

- [ ] `feat` — nova funcionalidade
- [ ] `fix` — correção de bug
- [ ] `docs` — mudança apenas em documentação
- [ ] `refactor` — refatoração sem alteração de comportamento
- [ ] `test` — criação ou ajuste de testes
- [ ] `chore` — tarefas de manutenção, dependências ou configuração

## Issue relacionada

<!-- Vincule a issue correspondente, se existir. Ex.: Closes #123 -->

Closes #

## Como testar localmente

<!-- Descreva os passos para validar esta mudança no ambiente de desenvolvimento. -->

1. `cp .env.example .env`
2. `docker compose -f infra/docker-compose.yml --env-file .env up -d --build`
3. Acesse `http://localhost:5173` e `http://localhost:3000/health`
4. ...

## Checklist de Qualidade

Alinhado ao [CONTRIBUTING.md](https://github.com/AdleyRodrigues/Baixometro/blob/main/CONTRIBUTING.md). Marque apenas o que foi executado com sucesso:

### Backend (Rust / Axum)

- [ ] `cargo fmt --all -- --check` passa sem divergências
- [ ] `cargo test --workspace` passa (incluindo a exportação de tipos `ts-rs`)
- [ ] `cargo build` compila com sucesso

### Frontend (React / Vite / TypeScript)

- [ ] `pnpm lint` passa sem erros
- [ ] `pnpm build:web` gera o build de produção com sucesso

### Contratos e privacidade

- [ ] Tipos atualizados em `packages/shared-types` quando houve mudança de contrato da API
- [ ] Nenhum dado sensível, CPF, nome, chave de acesso ou segredo foi incluído no código, logs ou testes
- [ ] A mudança respeita a privacidade dos usuários e utiliza apenas os fluxos oficiais de QR Code e XML da NFC-e
- [ ] Não introduz contornos de CAPTCHA, anti-bot ou qualquer mecanismo que viole os termos de uso da SEFAZ

## Contexto adicional

<!-- Screenshots, logs, decisões de arquitetura ou observações para os revisores. -->
