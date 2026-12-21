# AsterCast

Central de comandos para Windows x64 criada pela DS Creative. Pressione **Alt + Espaço** para localizar um aplicativo, abrir uma pasta, consultar um documento ou guardar uma ideia sem sair do teclado.

[**Baixar AsterCast 0.1.16 para Windows**](https://github.com/Diogogg27/AsterCast/releases/download/v0.1.16/AsterCast-Setup-0.1.16.exe) · [Última versão e SHA-256](https://github.com/Diogogg27/AsterCast/releases/latest) · [Relatar problema](https://github.com/Diogogg27/AsterCast/issues)

![Diário com entradas de exemplo](docs/diario.png)

## Primeiros passos

1. Baixe o instalador x64 e o arquivo SHA256SUMS.txt na página da versão. No PowerShell, execute `Get-FileHash .\AsterCast-Setup-0.1.16.exe` e compare o resultado. O instalador beta não tem assinatura digital.
2. Instale para seu usuário e abra pelo menu Iniciar. Clique no ícone da bandeja se a janela estiver oculta. Se outro app ocupar Alt + Espaço, confira o atalho na bandeja e altere nas configurações.
3. Digite o nome da ferramenta. Use ↑ e ↓ para navegar, Enter para executar e Esc para voltar. Use o botão Arquivos para pesquisar no computador.
4. O histórico da área de transferência começa desligado. Para ativá-lo, abra o menu do ícone da bandeja. Ele guarda até 50 textos, inclusive informações sensíveis que você copiar. Desligar a captura preserva registros anteriores. Exclua-os no histórico quando necessário.

## Recursos

| Área | Como usar |
| --- | --- |
| Comandos | Pesquise aplicativos, recentes, atalhos, arquivos, snippets e cálculos. |
| Favoritos | Acesse a biblioteca local por pasta e acompanhe as alterações do Chrome. A prévia HTTPS depende de o site permitir incorporação. |
| Organização | Crie tarefas e entradas no diário. Alt + ← e Alt + → trocam de nota no editor. |
| Painel | Alterne entre previsão, notícias, tarefas e notas. Personalize cartões, fontes, cores, opacidade e movimento. |
| Assistentes | Crie projetos, importe PDF, texto ou código e marque os documentos para a próxima pergunta. Ctrl + Enter envia. |
| Terminais | Selecione o símbolo de terminal para abrir a CLI na pasta pessoal ou em uma pasta de projeto, com as permissões da própria ferramenta. |

![Personalização da aba do assistente](docs/temas.png)

## Integrações opcionais

AsterCast não fornece contas, créditos ou chaves. Faça login diretamente no programa do provedor. Reinicie o AsterCast após alterar o PATH. Os modelos disponíveis variam por instalação, acesso, saldo e cota.

- **GPT** usa o [Codex](https://developers.openai.com/codex/) com login do ChatGPT. O seletor usa o catálogo local visível do Codex.
- **OpenCode** lê `opencode models` e envia ao identificador selecionado em `opencode run`. Requer a [CLI](https://opencode.ai/docs/cli/) disponível no PATH. Não requer o Desktop. Verifique a cobrança do provedor antes de enviar. O código 429 indica limite do serviço.
- **Gemini** usa [Antigravity CLI](https://antigravity.google/docs/cli/headless/) com login Google e catálogo de `agy models`. O menu inclui também Gemini CLI clássico, gcloud, gsutil e bq quando instalados. O Google Cloud pode gerar custos independentes da assinatura.
- A consulta rápida tem restrições de ferramentas. O terminal interativo é uma sessão separada. Skills, extensões e conectores dependem da configuração da CLI e da pasta escolhida. Perguntas e anexos não são transferidos para essa sessão.

![Busca de modelos em uma instalação de exemplo](docs/modelos.png)

## Dados e limites

Os dados da edição pública ficam em `%APPDATA%\AsterCast`, incluindo preferências, histórico opcional, snippets e widgets em JSON e projetos no armazenamento local do Electron. Não há criptografia própria desses arquivos. Use um perfil individual do Windows. Antes de remover dados, saia pela bandeja e faça backup da pasta. A desinstalação mantém os dados locais.

- O leitor de PDF extrai texto, sem OCR. Limites por importação de 8 arquivos e 16 MB combinados, até 300 páginas e 80 mil caracteres por arquivo. Cada solicitação comporta até 90 mil caracteres incluindo formatação. O espaço disponível depende do armazenamento local. O projeto guarda uma cópia textual, sem alterar o documento de origem.
- Só os documentos marcados acompanham a pergunta. Ao selecionar um documento, a pesquisa na web é desativada. Se reativada, termos podem ser pesquisados externamente. Os provedores e CLIs podem registrar consultas. Não envie segredos.
- Favoritos e ícones são lidos localmente. A prévia de uma página acessa o site. Tradução envia texto ao MyMemory. Clima e notícias consultam Open-Meteo, g1 ou Agência Brasil. O fundo opcional Colorflow carrega conteúdo externo.
- Abertura de programas, pesquisa local e atalhos dependem das permissões do Windows. Links do Drive e OneDrive abrem o navegador.

## Desenvolvimento

Windows x64, Node.js 22.13+ ou 24 LTS e npm. A versão fixa das dependências está em package-lock.json.

```powershell
npm ci
npm run typecheck
npm run build
npm start
```

Para desenvolvimento com atualização automática, execute `npm run dev`. Para empacotar, execute `npm run dist:win`. O instalador fica em `release`. Use uma conta de teste ao desenvolver.

| Camada | Implementação |
| --- | --- |
| Processo principal | Electron 45, Node.js e TypeScript em `electron/`. Integrações Windows, arquivos, atalhos, bandeja e processos das CLIs. |
| Comunicação | Funções específicas em `electron/preload.ts`, com tipos em `src/aster.d.ts`. |
| Interface | React 18, Vite 6, Motion, Lucide, CSS e componentes em `src/features/`. |
| Documentos | PDF.js em worker local carregado sob demanda. |
| Distribuição | electron-builder, NSIS, Windows x64, instalação por usuário. |

Depois do build, use `.\node_modules\.bin\electron.cmd tests/command-search.cjs` para validar a busca. O teste `tests/studio.cjs` usa perfil temporário e requer os catálogos das três CLIs. Consultas reais só são executadas quando as variáveis de teste correspondentes são habilitadas.

## Projeto

Versão beta. Envie relatos com a versão do aplicativo, versão do Windows e passos para reproduzir. Remova dados pessoais, chaves, caminhos privados e conteúdo de documentos antes de anexar capturas.

AsterCast e sua identidade visual pertencem aos respectivos titulares. A publicação do código não concede licença adicional de redistribuição. Consulte [avisos de terceiros](THIRD_PARTY_NOTICES.txt) para dependências e créditos.
