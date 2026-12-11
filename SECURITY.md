# Política de Segurança — Baixômetro 🔒

O **Baixômetro** é uma plataforma colaborativa de preços de supermercado que trata dados de notas fiscais de forma anônima. Levamos a segurança e a privacidade das pessoas usuárias a sério e agradecemos a colaboração de quem reporta vulnerabilidades de forma responsável.

---

## Versões Suportadas

Apenas a branch `main` recebe correções de segurança. Versões antigas, *forks* e implantações próprias não são oficialmente suportadas.

| Versão | Suportada |
|---|---|
| `main` (última versão) | ✅ Sim |
| Tags e releases anteriores | ❌ Não |

Recomendamos sempre atualizar a partir da `main` para receber as correções mais recentes.

---

## Como Reportar uma Vulnerabilidade

> ⚠️ **Não abra uma issue pública para relatar vulnerabilidades.** Issues públicas expõem o problema antes de uma correção estar disponível.

Utilize o **GitHub Security Advisories** do repositório:

👉 **https://github.com/AdleyRodrigues/Baixometro/security/advisories/new**

Esse canal permite uma discussão privada entre você e os mantenedores até que a correção seja publicada.

---

## O que Incluir no Relato

Para nos ajudar a avaliar e corrigir o problema rapidamente, inclua:

- **Descrição clara** da vulnerabilidade e do impacto potencial;
- **Camada afetada** (Frontend React/Web, Backend Rust/API, Importador NFC-e, Docker/Infraestrutura);
- **Passos para reproduzir** ou uma prova de conceito (PoC), quando possível;
- **Versão ou commit** em que o problema foi identificado;
- **Ambiente** utilizado (sistema operacional, navegador, versões de dependências relevantes);
- **Sugestão de correção**, se você tiver uma;
- **Forma de contato** para acompanharmos a tratativa.

**Nunca inclua dados pessoais reais** — CPF, nome completo, chaves de acesso válidas de notas fiscais ou credenciais de produção. Use dados fictícios ou anonimizados na sua PoC.

---

## Prazo de Resposta

- **Resposta inicial:** em até **72 horas** após o recebimento do relato via Security Advisories.
- **Atualizações:** manteremos você informado sobre o andamento da análise e da correção.
- **Divulgação coordenada:** pedimos que aguarde a publicação da correção antes de divulgar publicamente os detalhes da vulnerabilidade.

---

## Escopo de Privacidade e Ética do Projeto

O Baixômetro foi desenhado para ser **anônimo por padrão**. Isso faz parte do nosso contrato com as pessoas usuárias e é tratado como requisito de segurança.

### Anonimato das notas fiscais (LGPD)

- A doação de notas fiscais da NFC-e **não exige login ou cadastro**;
- **Dados pessoais não são armazenados:** CPF, nome do consumidor e demais informações pessoais contidas no QR Code ou no XML são descartados durante o processamento;
- Apenas dados de interesse coletivo são persistidos, como itens, preços, quantidades, CNPJ do estabelecimento e data da compra;
- Qualquer contribuição que introduza coleta, armazenamento, registro em log ou exposição de dados pessoais é considerada uma falha de segurança e será tratada como tal.

### Fluxos oficiais da NFC-e apenas

- O projeto prioriza e suporta exclusivamente os **fluxos oficiais de QR Code e XML da NFC-e**, conforme definidos pela SEFAZ;
- **Não aceitamos** e não implementaremos contornos de CAPTCHA, mecanismos de *bypass* de anti-bot, *scraping* agressivo ou qualquer técnica que viole os termos de uso dos portais oficiais;
- Relatos ou contribuições que proponham esse tipo de contorno serão recusados, independentemente do benefício aparente.

### Boas práticas esperadas

- Segredos, chaves e credenciais nunca devem ser versionados; use o `.env` (não versionado) conforme o `.env.example`;
- Dependências devem ser mantidas atualizadas, e vulnerabilidades conhecidas em bibliotecas devem ser reportadas da mesma forma;
- Código e logs não devem conter dados sensíveis.

---

## Agradecimentos

Agradecemos a todas as pessoas que dedicam tempo para tornar o Baixômetro mais seguro e a contribuir para um ecossistema open-source mais confiável. Com sua ajuda, mantemos a plataforma transparente, anônima e ética.
