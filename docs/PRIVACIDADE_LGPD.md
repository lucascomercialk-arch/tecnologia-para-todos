# Política de Privacidade e Proteção de Dados (LGPD) — Tecnologia para Todos

**Versão:** 1.0  
**Vigência / Última atualização:** 01 de dezembro de 2026  
**Controlador / Encarregado (DPO):** Lucas Rafael Kammer  
**Canal de atendimento ao titular:** **lucascomercialk@gmail.com**

---

## 1. Compromisso com a Privacidade e Uso Sem Cadastro

A plataforma **Tecnologia para Todos** foi desenhada segundo o princípio da **minimização de dados (*privacy by design*)** em conformidade com a Lei Geral de Proteção de Dados Pessoais (**Lei nº 13.709/2018 — LGPD**) e com o Marco Civil da Internet (**Lei nº 12.965/2014**).

Você **não precisa criar conta, informar nome, telefone ou e-mail** para acessar as trilhas de aprendizagem, consultar o glossário, programar no Playground (Python e HTML/CSS) ou gerar seu certificado de participação.

---

## 2. Quais Dados Tratamos, Para Quê e Com Qual Base Legal

A tabela abaixo resume com transparência exatamente o que ocorre em cada funcionalidade da plataforma, de acordo com a arquitetura implementada no código-fonte:

| Funcionalidade | Dados envolvidos | Onde ficam / Como são processados | Finalidade | Base legal (LGPD) |
| :--- | :--- | :--- | :--- | :--- |
| **Navegação e estudo local** | Preferência de idioma (`tpt_lang`), tema (`tpt_theme`), aula atual (`tpt.currentLesson`), aulas/cards/desafios concluídos (`tpt_progress`, `tpt_challenges`, `tpt.completedCards`) e identificador aleatório local (`anon_id`: `usr_...`) | Armazenados **exclusivamente no navegador** do Usuário (`localStorage`) | Lembrar preferências visuais e salvar progresso offline sem exigir login | Legítimo interesse e execução da funcionalidade solicitada (art. 7º, V e IX) |
| **Login opcional na nuvem** | Endereço de e-mail, identificador interno de usuário (`auth.users.id`) e JSON de progresso das trilhas (`public.user_progress`) | Supabase Auth e banco Postgres protegido por **Row Level Security (RLS)** (`auth.uid() = user_id`), apenas se o Usuário optar por entrar com Google ou Magic Link | Sincronizar progresso entre dispositivos diferentes | Execução de serviço solicitado pelo titular e consentimento (art. 7º, I e V) |
| **Emissão de certificado (PNG)** | Nome informado no formulário do certificado | Processado **100% localmente no navegador** via `<canvas>`; **nunca** é enviado ao servidor nem salvo em banco de dados | Renderizar a imagem PNG para download pelo próprio estudante | Execução de funcionalidade local sem coleta pelo Controlador |
| **Telemetria anônima (`POST /api/metrics`)** | Apenas `anon_id` pseudônimo (`usr_...`) e uma *allowlist* fechada de 4 eventos (`tab_view`, `lesson_completed`, `playground_run`, `certificate_issued`) com metadados básicos (`tab`, `track`, `lesson_id`, `lang`, `success`, `error_type`). **Nunca** envia código-fonte, nome ou e-mail | API própria (`tpt-tasks-api`) em banco SQLite com poda automática após **180 dias** | Medir quais aulas e recursos ajudam mais os estudantes e identificar erros de sintaxe mais comuns | Legítimo interesse para melhoria educacional com dados pseudonimizados (art. 7º, IX) |
| **Melhorias & Bugs (`POST /api/tasks`)** | Título, descrição, módulo, prioridade e identificador técnico anônimo do navegador (`tpt_client_id` / `X-Client-Id`, mais fila/cache locais `tpt_owned_tasks`, `tpt_pending_sync`, `tpt_tasks_cache`) | API própria (`tpt-tasks-api`) e sincronização opcional como **Issue pública no GitHub** | Registrar sugestões de melhoria e relatos de bugs | Execução da solicitação do usuário e consentimento (art. 7º, I e V) |
| **Segurança e prevenção a abuso** | Endereço IP e cabeçalhos técnicos de requisição HTTP | Logs de acesso/rate-limiting em memória e infraestrutura de borda (Cloudflare / Tailscale Funnel) | Proteger a plataforma e a API contra spam, força bruta e ataques automatizados | Cumprimento de obrigação legal (art. 7º, II — Marco Civil) e legítimo interesse de segurança (art. 7º, IX) |

> ⚠️ **Atenção sobre "Melhorias & Bugs":** Nunca inclua seu nome completo, e-mail, telefone, senhas ou dados pessoais de terceiros nos campos de título ou descrição, pois os envios podem se tornar **Issues públicas no GitHub**.

---

## 3. Cookies e Tecnologias de Armazenamento

A plataforma **não utiliza cookies de publicidade, marketing, retargeting ou rastreamento comportamental de terceiros**.

Utilizamos apenas:
- **`localStorage` / `sessionStorage`** para preferências de interface, progresso local de estudos, fila offline de tasks e identificadores técnicos anônimos (`anon_id` / `tpt_client_id`);
- **Armazenamento técnico de sessão** gerenciado pelo SDK do Supabase exclusivamente quando o Usuário realiza login opcional na nuvem.

Você pode limpar esses dados a qualquer momento nas configurações do seu navegador.

---

## 4. Compartilhamento com Terceiros e Transferência Internacional (Art. 33 da LGPD)

Não vendemos, alugamos nem comercializamos quaisquer dados de usuários. Para viabilizar o funcionamento técnico gratuito da plataforma, determinados fluxos interagem com provedores especializados que podem operar servidores fora do Brasil (ex.: Estados Unidos ou União Europeia), mediante salvaguardas contratuais e padrões de segurança compatíveis com a LGPD:

1. **Cloudflare (Workers / Pages):** entrega dos arquivos estáticos da interface e aplicação de cabeçalhos de segurança HTTP (`_headers`).
2. **Supabase (Auth + Postgres):** utilizado **apenas** quando o Usuário opta por autenticar-se (Google ou Magic Link por e-mail) para salvar seu progresso na nuvem.
3. **Google:** utilizado **apenas** se o Usuário escolher o botão "Continuar com Google" (OAuth) e para carregamento de fontes tipográficas (`Google Fonts`).
4. **jsDelivr CDN:** entrega dos pacotes estáticos client-side (Monaco Editor, Pyodide WebAssembly e SDK do Supabase com verificação de integridade *SRI SHA-384*).
5. **GitHub:** recebe título, descrição, módulo e prioridade enviados na aba **Melhorias & Bugs** quando a sincronização de Issues está habilitada.
6. **Servidor próprio (`tpt-tasks-api` via Tailscale Funnel):** recebe os envios da aba **Melhorias & Bugs** e os eventos da telemetria anônima agregada.

---

## 5. Medidas Técnicas e Organizacionais de Segurança

Adotamos boas práticas de engenharia de segurança para proteger os dados tratados:

- **Isolamento no navegador:** políticas rígidas de *Content Security Policy (CSP)*, `HSTS`, `X-Content-Type-Options: nosniff`, `frame-ancestors 'none'`, pré-visualização HTML/CSS isolada em `iframe` com `sandbox=""` e renderização segura com `textContent` (prevenção a XSS validada em CI);
- **Segurança no banco de dados (Supabase):** *Row Level Security (RLS)* ativo garantindo que cada usuário autenticado leia e altere exclusivamente o próprio registro (`auth.uid() = user_id`), com exclusão em cascata (`on delete cascade`);
- **Segurança na API (`tpt-tasks-api`):** validação estrita de entrada via Pydantic (`extra="forbid"`), consultas SQL parametrizadas, limites de taxa (*rate limiting*) por IP e cliente, comparação em tempo constante para segredos e mascaramento automático de tokens em logs;
- **Verificações contínuas:** auditoria automatizada de dependências e análise estática via CodeQL no GitHub Actions.

Mais detalhes técnicos estão disponíveis em [`SECURITY.md`](../SECURITY.md).

---

## 6. Retenção e Eliminação de Dados

- **Dados locais (`localStorage`):** permanecem apenas no navegador do Usuário até que ele limpe os dados do site;
- **Conta e progresso na nuvem (Supabase):** mantidos enquanto a conta estiver ativa; quando excluída, o registro em `public.user_progress` é removido automaticamente em cascata (`on delete cascade`);
- **Telemetria anônima (SQLite):** podada automaticamente após **180 dias** (ou ao atingir o limite máximo configurado de registros);
- **Melhorias & Bugs / Issues no GitHub:** mantidas para histórico público do projeto open source, podendo ser editadas ou removidas mediante solicitação caso contenham dado pessoal inserido acidentalmente.

---

## 7. Direitos dos Titulares (Art. 18 da LGPD)

Nos termos do art. 18 da LGPD, você tem direito a solicitar ao Controlador, a qualquer momento e gratuitamente:

1. **Confirmação** da existência de tratamento e **acesso** aos seus dados pessoais;
2. **Correção** de dados incompletos, inexatos ou desatualizados;
3. **Anonimização, bloqueio ou eliminação** de dados desnecessários, excessivos ou tratados em desconformidade;
4. **Portabilidade** dos dados de progresso armazenados na nuvem, quando aplicável;
5. **Eliminação completa** da conta opcional no Supabase e dos dados associados (ou remoção de dado pessoal enviado por engano na aba Melhorias & Bugs);
6. **Informação** sobre entidades públicas e privadas com as quais houve compartilhamento;
7. **Revogação do consentimento** e esclarecimentos sobre as consequências do não fornecimento.

### Como exercer seus direitos

Envie um e-mail para **lucascomercialk@gmail.com** com o assunto `[LGPD] Solicitação do Titular`, informando o e-mail utilizado no login opcional (se houver) ou o link/título da Issue em questão. As solicitações serão atendidas em prazo razoável de até **15 (quinze) dias**.

---

## 8. Crianças e Adolescentes

A plataforma não coleta intencionalmente dados pessoais de crianças ou adolescentes sem autorização dos pais ou responsáveis legais. Caso você seja pai, mãe ou responsável e identifique que um menor criou uma conta opcional (Google ou e-mail) sem sua autorização, entre em contato pelo e-mail **lucascomercialk@gmail.com** para providenciarmos a imediata exclusão da conta e dos dados associados.

---

## 9. Alterações desta Política

Esta Política pode ser atualizada sempre que houver alterações nos fluxos de dados, integrações ou exigências regulatórias. A versão atualizada indicará a nova data de vigência no topo do documento.
