# Termos de Uso — Tecnologia para Todos

**Versão:** 1.0  
**Vigência / Última atualização:** 01 de dezembro de 2026  
**Plataforma:** [tecnologia-para-todos.lucascomercialk.workers.dev](https://tecnologia-para-todos.lucascomercialk.workers.dev)  
**Repositório:** [github.com/lucascomercialk-arch/tecnologia-para-todos](https://github.com/lucascomercialk-arch/tecnologia-para-todos)

---

## 1. Identificação do Mantenedor e Natureza do Projeto

A plataforma **Tecnologia para Todos** é um projeto educacional independente, gratuito e sem fins lucrativos, desenvolvido e mantido por **Lucas Rafael Kammer** ("Mantenedor"), residente em Jaraguá do Sul (SC), Brasil, com canal de contato em **lucascomercialk@gmail.com**.

Embora a iniciativa tenha nascido e se inspirado na experiência voluntária do Mantenedor ministrando aulas de programação no projeto comunitário homônimo em Jaraguá do Sul (SC), esta plataforma web é mantida de forma pessoal e autônoma, **não possuindo vínculo jurídico, comercial, trabalhista ou institucional formal com a Católica SC ou qualquer outra instituição de ensino**, salvo menção expressa e documentada em sentido contrário.

---

## 2. Aceitação e Objeto

Ao acessar ou utilizar a plataforma, você ("Usuário" ou "Estudante") concorda com estes Termos de Uso e com a [Política de Privacidade e LGPD](./PRIVACIDADE_LGPD.md). Caso não concorde com qualquer disposição, recomenda-se interromper o uso da plataforma.

O serviço tem por objetivo disponibilizar conteúdos introdutórios de lógica de programação, Python, HTML & CSS, glossário interativo e um ambiente de prática no navegador, fornecidos gratuitamente **"no estado em que se encontram" (*as is*) e "conforme disponibilidade" (*as available*)**, sem garantia de funcionamento ininterrupto, ausência de erros ou manutenção perpétua.

---

## 3. Uso Gratuito e Acesso Sem Cadastro

1. Todas as trilhas didáticas, glossário, playground e geração de certificados funcionam **sem necessidade de cadastro ou login**.
2. A criação ou vinculação de conta (via Google OAuth ou link mágico por e-mail no Supabase Auth) é **estritamente opcional**, servindo apenas para sincronizar o progresso de estudos entre dispositivos.
3. O Usuário pode encerrar o uso ou desconectar sua conta a qualquer momento, sem ônus ou fidelidade.

---

## 4. Certificados de Participação

A plataforma permite gerar um certificado em imagem (PNG) ao concluir as aulas de uma trilha, processado integralmente no navegador do Usuário. O Usuário reconhece e concorda que:

- O certificado possui caráter **exclusivamente informativo, recreativo e comunitário**, atestando a conclusão dos exercícios locais na plataforma;
- **Não** constitui diploma acadêmico, título profissional, certificação técnica oficial, curso livre reconhecido pelo Ministério da Educação (MEC) nem garantia de qualificação profissional ou empregabilidade;
- O nome inserido no certificado é informado pelo próprio Usuário e não passa por validação documental ou verificação de identidade.

---

## 5. Uso do Playground (Python e HTML/CSS)

O Playground executa códigos **100% no lado do cliente (no próprio navegador do Usuário)**:

- Códigos Python são executados via **Pyodide (WebAssembly)** em um *Web Worker* dedicado.
- Códigos HTML/CSS são pré-visualizados em um `iframe` isolado com atributo `sandbox=""`.

Por conta dessa arquitetura:

- O Mantenedor **não se responsabiliza** por lentidão, alto consumo de memória ou travamento da aba do navegador decorrentes de códigos escritos pelo Usuário (como laços de repetição infinitos ou alocação excessiva de memória);
- Códigos digitados no editor são mantidos apenas na sessão/armazenamento local do navegador e podem ser perdidos caso o Usuário limpe o cache, utilize navegação anônima ou feche a página sem baixar o arquivo;
- É vedado utilizar a plataforma para testar, hospedar ou distribuir códigos maliciosos, tentativas de engenharia reversa de infraestrutura de terceiros ou qualquer atividade ilícita.

---

## 6. Formulário de "Melhorias & Bugs" e Conteúdo Público

A aba **Melhorias & Bugs** permite enviar sugestões de funcionalidades e relatos de falhas. Ao enviar qualquer texto por esse formulário, o Usuário declara ciência de que:

1. As solicitações enviadas podem ser sincronizadas automaticamente como **Issues públicas no repositório do GitHub** (`lucascomercialk-arch/tecnologia-para-todos`), ficando visíveis para qualquer pessoa na internet;
2. **É estritamente proibido** inserir dados pessoais próprios ou de terceiros (nome completo, CPF, telefone, e-mail, endereço), senhas, tokens, chaves de API, links privados ou conteúdo ofensivo, discriminatório, difamatório, publicitário (spam) ou que viole direitos autorais;
3. O Mantenedor reserva-se o direito de editar, ocultar, recusar ou excluir qualquer submissão que viole estes Termos ou exponha dados sensíveis, sem obrigação de acolher ou implementar todas as sugestões enviadas.

---

## 7. Crianças e Adolescentes

A plataforma tem foco educacional e não exige criação de conta para estudar. Contudo, caso crianças ou adolescentes menores de 18 (dezoito) anos optem por utilizar recursos que envolvam fornecimento de dados pessoais (como autenticação opcional por Google ou e-mail), deverão fazê-lo **com ciência, supervisão e consentimento específico de pelo menos um dos pais ou responsável legal**, nos termos do art. 14 da Lei Geral de Proteção de Dados (Lei nº 13.709/2018) e do Estatuto da Criança e do Adolescente.

---

## 8. Propriedade Intelectual

1. A identidade visual, estrutura da interface, textos didáticos, traduções e código-fonte da plataforma permanecem sob titularidade do Mantenedor e dos respectivos colaboradores do repositório, respeitadas as licenças de bibliotecas de terceiros utilizadas (como Monaco Editor, Pyodide, Tailwind CSS e Supabase JS).
2. Os trechos de código criados livremente pelo Estudante no Playground pertencem integralmente ao próprio Estudante.
3. Sugestões de melhoria enviadas voluntariamente na aba **Melhorias & Bugs** poderão ser incorporadas livremente ao projeto educacional, sem ônus ou expectativa de remuneração.

---

## 9. Isenção e Limitação de Responsabilidade

Na máxima extensão permitida pela legislação brasileira aplicável (incluindo o Código Civil, o Código de Defesa do Consumidor, quando cabível, e a Lei nº 12.965/2014 — Marco Civil da Internet):

- O Mantenedor **não responde** por danos diretos, indiretos, lucros cessantes, perda de dados locais (ex.: limpeza de `localStorage` ou troca de aparelho sem login) ou indisponibilidades decorrentes de falhas de conexão do Usuário ou de serviços de terceiros (Cloudflare, Supabase, Google, jsDelivr CDN, GitHub ou provedores de rede);
- O Mantenedor não garante que os exemplos didáticos atendam a requisitos específicos de ambientes corporativos ou sistemas de produção sem adaptação adequada.

---

## 10. Segurança e Divulgação Responsável

Caso você identifique alguma vulnerabilidade de segurança na plataforma ou na API de tarefas, consulte a política em [`SECURITY.md`](../SECURITY.md) e utilize o canal privado (*Security → Advisories* no GitHub) ou o e-mail **lucascomercialk@gmail.com** antes de qualquer divulgação pública.

---

## 11. Alterações destes Termos

Estes Termos podem ser atualizados periodicamente para refletir evoluções técnicas, novas trilhas de aprendizagem ou adequações legais. A versão vigente e sua data de atualização estarão sempre disponíveis neste documento e no modal legal da plataforma. O uso continuado após a publicação das alterações implica ciência das novas condições.

---

## 12. Legislação Aplicável e Foro

Estes Termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro da **Comarca de Jaraguá do Sul, Estado de Santa Catarina**, para dirimir eventuais controvérsias oriundas deste instrumento, ressalvado o foro legal do domicílio do Usuário nas hipóteses em que a legislação consumerista assim assegurar.
