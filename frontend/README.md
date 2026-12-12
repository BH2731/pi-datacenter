# EcoFlow · Dashboard do Datacenter de IA

Frontend React (Vite) do Projeto Integrador. Consome a API Spring Boot (EC2), que lê o MySQL (RDS).

## Telas

| Tela | O que mostra |
|---|---|
| Visão geral | Indicadores do período, consumo de energia por dia, alertas recentes, status das medições, eficiência por zona e comparativo por turno |
| Medições | Tabela completa das leituras, com ordenação por coluna, paginação e exportação CSV do recorte filtrado |
| Alertas | Alertas gerados a partir das medições, agrupados por dia, com filtro por severidade, tipo e "não lidos" |
| Sustentabilidade | Custo estimado, emissão de CO₂, uso e reaproveitamento de água, composição do consumo e totais por zona |
| Funcionários | Só administradores: cadastro de funcionários, perfil de acesso, ativar/desativar e geração de códigos de acesso |
| Primeiro acesso | Tela pública em que o funcionário cria ou redefine a senha com o código recebido |
| Configurações | Notificações e regras de alerta, dados e atualização, acessibilidade (tema claro/escuro/automático, idioma português/inglês, tamanho do texto, alto contraste, menos animações), segurança (troca de senha, saída por inatividade) e perfil |

### Filtros

A barra de filtros vale para todas as telas e fica salva durante a sessão:

- **Período:** últimos 7, 30 ou 90 dias (contados a partir da última medição), todo o período ou intervalo personalizado.
- **Zona, turno e status:** seleção múltipla.
- **Mais filtros:** faixa de horário (aceita atravessar a meia-noite, ex.: 22h–05h59), faixas de consumo de energia, consumo de água, utilização das GPUs, eficiência energética e eficiência hídrica, e "somente leituras inconsistentes".

Cada filtro ativo aparece como um chip removível.

### Alertas e notificações

Os alertas são calculados no frontend a partir das medições, com regras configuráveis em **Configurações** (salvas no navegador):

| Regra | Severidade | Padrão |
|---|---|---|
| Status "Crítico" | Crítico | — |
| Eficiência energética baixa | Aviso | abaixo de 75% |
| Eficiência hídrica baixa | Aviso | abaixo de 72% |
| GPUs no limite | Aviso | a partir de 98% |
| Leitura inconsistente (GPUs + refrigeração > total, ou água reaproveitada > consumida) | Informativo | — |

Eles aparecem em três lugares: no painel "Alertas no período" da visão geral, no **sino** do topo (últimos 7 dias de dados, com contador de não lidos) e como **aviso no canto da tela** ao entrar e sempre que uma atualização automática trouxer alertas novos.

## Executar localmente

```bash
npm install
npm run dev
```

Sem `.env`, o app roda em **modo demonstração** (login `admin@admin` / `admin123`; funcionários cadastrados ficam salvos no navegador) com as 5.000 medições do script SQL do projeto (`src/data/medicoes-demo.json`), com o mesmo comportamento de filtros da API.

## Conectar à API

Crie `.env` a partir de `.env.example`:

```env
VITE_API_URL=http://IP-PUBLICO-DA-EC2:8080/api
VITE_USE_MOCK=false
```

Endpoints usados (todos exigem o token JWT, exceto o login):

| Método | Endpoint | Uso |
|---|---|---|
| `POST` | `/auth/login` | Login; retorna `{ token, expiresIn, user }` |
| `POST` | `/auth/alterar-senha` | Troca de senha (Configurações > Segurança) |
| `POST` | `/auth/redefinir-senha` | Primeiro acesso / nova senha com código |
| `GET` `POST` `PATCH` | `/usuarios`, `/usuarios/{id}`, `/usuarios/{id}/codigo-acesso` | Funcionários (somente ADMIN) |
| `GET` | `/zonas`, `/turnos`, `/status-eficiencia` | Opções dos filtros |
| `GET` | `/parametros-sustentabilidade` | Tarifas e fator de CO₂ |
| `GET` | `/medicoes/periodo` | Primeira e última medição |
| `GET` | `/medicoes?…filtros` | Medições filtradas (parâmetros em `backend/.../dto/FiltroMedicao.java`) |

Se o token vencer, o app volta para a tela de login.

## Publicação

```bash
npm run build
```

A pasta `dist` pode ser publicada no AWS Amplify (App root `frontend`, saída `dist`). Configure o fallback de rotas para `index.html`.
