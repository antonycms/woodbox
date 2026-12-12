@/home/antony/.codex/RTK.md

# Woodbox — regras para agentes

## Escopo

- Aplicação desktop Electron + React para gerenciamento de bancos de dados.
- Stack principal: Electron 43, electron-vite, React 19, TypeScript, CSS Modules, Monaco Editor, Knex, PostgreSQL, MySQL e SQLite.
- `src/main`: processo principal do Electron, IPC, conexões, queries e storage local.
- `src/preload`: ponte segura entre Electron e renderer.
- `src/renderer`: interface React.
- Interface e mensagens de produto devem usar português brasileiro, salvo textos técnicos de SQL/banco.

## Regras globais

- Faça mudanças pequenas e focadas no pedido.
- Não aplique lint/format geral, apenas no que for modificado.
- Não altere linhas, imports, estilos ou arquivos fora do necessário.
- Reutilize padrões existentes antes de criar abstrações novas.
- Evite `any` quando houver tipo viável, mesmo com `strict: false` no projeto.
- Use aliases existentes:
  - `@renderer/*` dentro do renderer.
  - `@shared/*` para tipos e utilitários compartilhados no main, preload e renderer.
  - imports relativos no `src/main` e `src/preload` para os demais módulos, seguindo o padrão atual.
- Em comandos shell, siga o RTK: prefixe com `rtk`.
- Não introduza Tailwind, styled-components ou nova lib visual sem pedido explícito.

## Comandos úteis

Na raiz:

```bash
rtk npm run dev
rtk npm run typecheck
rtk npm run build
```

Typecheck separado:

```bash
rtk npm run typecheck:node
rtk npm run typecheck:web
```

Atenção: `npm run lint` executa Biome com `check --write`. Só rode se for pedido ou combinado.

## Versões e tags

- Ao gerar uma nova tag de versão, atualize antes o `version` do `package.json`.
- Faça commit da mudança de versão antes de criar a tag.
- Antes de criar a tag, analise os commits desde a última tag de versão (`git describe --tags --abbrev=0` e `git log <tag>..HEAD --oneline`).
- Gere release notes a partir desses commits, incluindo apenas mudanças perceptíveis ao usuário, como correções, melhorias de uso, desempenho, compatibilidade e recursos novos.
- Não inclua mudanças internas sem impacto direto no usuário, como documentação do projeto, refactors internos, ajustes de CI/build sem efeito no produto ou tarefas de manutenção.
- Crie tags de versão como tags anotadas, sempre com mensagem em inglês, pois a mensagem da tag é usada como descrição da Release pela GitHub Action: `git tag -a vX.Y.Z -m "..."`.
- Depois faça push do commit e da tag.

## Estrutura do projeto

```txt
src/
├── main/               # Processo principal Electron
│   ├── database/       # Conexões, dialetos, queries e execução SQL
│   ├── files/          # Operações de arquivos
│   ├── storage/        # Persistência local via electron-store
│   └── utils/          # Helpers de IPC/eventos
├── preload/            # API exposta ao renderer
├── shared/             # Contratos e utilitários compartilhados entre camadas
└── renderer/           # React frontend
    └── src/
        ├── components/ # Componentes reutilizáveis
        ├── stores/     # Estado e ações com Zustand
        ├── database/   # Tipos/helpers de banco usados no renderer
        ├── hooks/      # Hooks reutilizáveis
        ├── styles/     # Reset, tema e ícones
        ├── utils/      # Utilidades do renderer
        └── views/      # Telas principais
```

## Renderer (`src/renderer`)

### Base técnica

- Use React com componentes funcionais.
- Use `@renderer/...` para imports do renderer.
- Prefira reutilizar componentes, hooks, stores e utils existentes antes de criar novos.
- Não crie estado manual extenso quando já houver hook ou store no projeto que resolva o caso.
- Ícones devem seguir `unplugin-icons` com imports `~icons/{collection}/{name}`; quando fizer sentido, centralize em `src/renderer/src/styles/icons.tsx`.

### Estrutura e componentes

- Componentes reutilizáveis ficam em `src/renderer/src/components/<Nome>/index.tsx`.
- Estilos locais ficam em `styles.module.css` ao lado do componente.
- Views/telas principais ficam em `src/renderer/src/views/<NomeDaView>/index.tsx`.
- Hooks reutilizáveis ficam em `src/renderer/src/hooks`.
- Utils reutilizáveis ficam em `src/renderer/src/utils`.
- Quando uma view tiver componentes usados apenas nela, isole em `components/` dentro da pasta da própria view.
- Só mova para `src/renderer/src/components` quando o componente for realmente reutilizado por mais de uma view/fluxo.
- Ao criar view ou componente novo, crie uma pasta com o nome da view/componente e coloque os arquivos dentro dela.
- Estrutura padrão: `index.tsx`; quando necessário, adicionar `constants.ts`, `dtos.ts`, `types.ts`, `utils.ts`, `styles.module.css`, `hooks/` e `components/`.
- Mantenha no `index.tsx` da view apenas a orquestração principal: carregamento essencial, estados de abertura e composição da tela.
- Evite acumular componentes grandes, cards, modais, menus e helpers específicos no `index.tsx`.
- Lógicas exclusivas de modal/dropdown/painel devem ficar dentro do próprio componente.
- Operações usadas só por um modal/dropdown/painel devem ser disparadas nele pelos hooks de domínio, não na view pai.
- A view pai deve passar apenas dados mínimos de contexto para filhos, como `active`, `onClose`, ids e registro selecionado.
- Evite duplicar tipos, constantes, mapeamentos e formatadores; extraia para arquivo local quando for específico da view ou para `utils`/`hooks` quando for reutilizável.
- Ao extrair componentes ou hooks, preserve quando o estado é mantido ou reiniciado, inclusive ao abrir/fechar painéis e trocar de conexão. Revise dependências dos hooks e a limpeza de timers, eventos e subscriptions.

### UI e estilo

- Em formulários, use `Row` e as props de grid dos próprios controles (`xs`, `sm`, `md`, `lg`, `xl`). Não adicione `div`, `Column` ou CSS só para definir a largura de um controle que já aceita essas props. Exemplo: [Configurações gerais](src/renderer/src/components/SettingsModal/components/SettingsGeneralPanel/index.tsx).
- Preserve a identidade atual: interface escura, focada, técnica, com destaque neon/suave para ações e estados.
- Labels e textos decorativos devem desabilitar seleção: use `userSelect={false}` no componente `Text`; se não usar `Text`, aplique via CSS. SQL, dados, logs e detalhes de erros devem continuar copiáveis.
- Antes de criar novas cores, consulte `src/renderer/src/styles/theme/default.ts`.
- Prefira tokens do tema atual (`__colors`) e variáveis CSS derivadas de `useThemeStore`.
- Não hardcode cores repetidas quando já houver valor equivalente no tema.
- Mantenha CSS Modules local ao componente.
- Evite mudanças visuais amplas em componentes compartilhados sem necessidade.

### Estado, eventos e feedback

- Evite prop drilling para dados derivados ou compartilhados por vários filhos. Quando vários componentes de um mesmo fluxo precisarem das mesmas informações, centralize no store ou hook de domínio já existente.
- Não recalcule dados globais derivados em múltiplos componentes, como dialeto, permissões, suportes e contexto ativo. Calcule uma vez no ponto dono do fluxo e exponha por store, hook ou props mínimas.
- Componentes filhos devem receber apenas dados realmente locais à composição. Dados de domínio devem vir do store ou hook do domínio.
- Ao refatorar props para store ou hook, preserve o ciclo de vida atual: reset ao trocar entidade, sincronização após apply, reloads e callbacks de atualização.
- Acesse dados e operações pelas stores Zustand em `@renderer/stores/...`: `useWorkspaceStore`, `useSnippetsStore`, `useAIStore`, `useDatabaseStore`, `useDialogsStore`, `useUpdatesStore` e `useReactNativeBridgeStore`.
- Use seletores por propriedade ou `useShallow` para selecionar várias propriedades. Não assine a store inteira. Agrupamentos de projetos/conexões usam o seletor memoizado de `stores/Workspace/selectors.ts`.
- Workspace reúne projetos, conexões e scripts; IA reúne provedores e conversas. Preserve as ações coordenadas e atualizações imutáveis de listas/Maps. Não recrie um Store geral.
- Inicialize as stores explicitamente na raiz com `initializeStores`; cada domínio compartilha seu carregamento inicial e permite nova tentativa após falha. Persistência e credenciais continuam no main, sem middleware `persist` no renderer.
- Não use React Context para estado da aplicação. Interface usa `Theme`, `I18n`, `Toast`, `AppTab` e `AIChatPanel` em `stores`. Tabelas criam stores independentes (`createTableInfoStore`) por instância, passadas explicitamente por props; nunca transforme esse estado em singleton global. `TabSplit` mantém seu estado local e se comunica com as barras por props/callbacks.
- `AppTab.restoreSession` restaura abas, grupos e seleção conjuntamente; grupos vazios são removidos pelas próprias ações, sem efeitos de limpeza nos componentes.
- Para persistência JSON no renderer, use os helpers de `utils/storage.ts`, reutilizados por `useStorage`, com suporte a localStorage/sessionStorage. Valide o formato dos dados recuperados antes de usá-los.
- `ToastHost`, `AppTabLifecycle` e `StoreInitialization` cuidam da renderização e dos efeitos de interface, sem Providers. Dados locais derivados podem continuar em props/useState.
- Todo texto visível ao usuário no renderer deve usar `useI18nStore` com chaves em `src/renderer/src/stores/I18n`; não deixe labels, placeholders, tooltips, títulos de modal ou toasts hardcoded.
- Ao criar ou alterar chaves de tradução, atualize `languages/ptBR.ts` e `languages/en.ts` em conjunto.
- Use hooks existentes como `useForm`, `useStorage`, `useDebounce`, `useResize` e `useLatestFunc` quando aplicável.
- Para mensagens ao usuário, use o padrão de Toast existente.
- Mensagens de erro e confirmação devem ser claras e em português brasileiro.
- Normalize erros exibidos ao usuário com `getErrorMessage`; no renderer, use fallback traduzido.

### Edição de linhas

- Reutilize `hooks/useRowChanges.ts` e `utils/tableRows.ts` nos fluxos de edição de dados, sem duplicar o gerenciamento de alterações.
- Preserve as diferenças entre `NULL`, valor padrão e campo não informado, além dos comportamentos de cancelamento, exclusão e modo somente leitura.

### Ordem dos Hooks

Sempre que possível, organize hooks dentro do componente nesta ordem:

1. Estado global.
2. Estado local.
3. Referências.
4. Hooks personalizados.
5. `useMemo` e `useCallback`.
6. `useEffect` e `useLayoutEffect`.

`useMemo`, `useCallback` e efeitos devem ficar agrupados logo antes do `return`, sem ficarem espalhados entre handlers.
- Exceção: quando um hook personalizado recebe um callback como parâmetro e precisa dele estável para montar handlers internos, é aceitável declarar esse `useCallback` imediatamente antes do hook consumidor. Prefira essa exceção a introduzir wrappers indiretos sem ganho real de legibilidade ou comportamento.

## Main process (`src/main`)

- Registre handlers IPC com `addListener`.
- Handlers devem retornar pelo wrapper atual `{ data, error }`; não duplique try/catch quando `addListener` já cobre o caso.
- Regras de conexão e execução SQL devem ficar em `src/main/database`.
- Persistência local deve ficar em `src/main/storage`.
- Operações de arquivos devem ficar em `src/main/files`.
- Não exponha credenciais no renderer além do que já estiver salvo/necessário para a UI.
- Ao abrir conexões, garanta destruição/fechamento quando aplicável para evitar vazamentos.
- Preserve `closeAllConnections` no encerramento da aplicação.

## Banco de dados

- Geração e regras de DDL pertencem ao main; shared transporta contratos. Tipos dos rascunhos de estrutura da interface ficam em `stores/TableInfo/types.ts`.
- Suporte a recursos específicos de banco deve vir dos metadados/adapters quando possível, não de checagens espalhadas na UI.
- A UI deve consumir flags de suporte já normalizadas, ocultando ou desabilitando recursos indisponíveis.

- Use Knex e os adaptadores existentes em `src/main/database/dialects`.
- Ao adicionar suporte a dialeto ou query de metadados, atualize o adapter e os arquivos de `queries` correspondentes.
- Não monte SQL com concatenação quando houver entrada do usuário; use mecanismos seguros do Knex/driver.
- Tenha cuidado com SQL executado livremente pelo usuário: não reescreva a query sem motivo.
- Em resultados tabulares, preserve paginação, metadados e compatibilidade entre PostgreSQL, MySQL e SQLite.

## Preload e IPC

- No renderer, centralize `window.api` nas ações das stores de domínio; componentes e views consomem essas stores, sem acessar a ponte diretamente. Não use canais IPC ou APIs genéricas de Electron.
- Contratos da API ficam em `src/shared/types/api.ts` e os canais em `src/shared/types/ipc.ts`; sincronize método, schema de entrada no main, handler e preload.
- Eventos expostos devem entregar apenas o payload e retornar uma função de cancelamento. Para erros de IPC, use `getErrorMessage`, pois a rejeição pode ser um objeto serializado com posição SQL.
- Mantenha `contextIsolation` compatível com o padrão atual.
- Se expuser nova API no preload, atualize também `src/preload/index.d.ts`.
- Prefira canais IPC nomeados no padrão atual, por exemplo:
  - `@get:...`
  - `@post:...`
  - `@delete:...`
  - `@event:...`
- Evite chamadas diretas do renderer a APIs Node/Electron fora da ponte permitida.

## TypeScript e tipos globais

- Tipos compartilhados ficam em `src/shared/types` e devem ser importados diretamente por quem os usa, sem aliases globais ou reexports nas outras camadas.
- Tipos globais do main ficam em `src/main/@types`.
- Tipos globais do renderer ficam em `src/renderer/src/@types`.
- Tipos da ponte preload ficam em `src/preload/index.d.ts`.
- Prefira tipos explícitos em contratos entre main, preload e renderer.
- Use `unknown` para valores dinâmicos e erros; faça narrowing antes de acessar suas propriedades. Não substitua `any` por casts amplos apenas para passar no typecheck.
- Reutilize `DatabaseRow`, de `src/shared/types/database.ts`, para resultados de banco sem estrutura conhecida; use tipos específicos quando a estrutura for conhecida.
- Ao mudar payload de IPC, sincronize chamada, handler e tipo relacionado.

## Validação antes de finalizar

- Em mudanças no renderer, identifique o componente ou fluxo equivalente mais próximo no Woodbox antes de editar. Antes de finalizar, revise no diff cada wrapper, estilo, componente e helper novo: reutilize o padrão existente quando ele resolver o caso. Se precisar desviar, explique o motivo no resumo da entrega. Typecheck e build não substituem essa revisão.

- Mudança só no renderer:

```bash
rtk npm run typecheck:web
```

- Mudança só no main/preload:

```bash
rtk npm run typecheck:node
```

- Mudança transversal ou incerta:

```bash
rtk npm run typecheck
```

- Typecheck não substitui teste de comportamento. Em alterações de edição, captura e exportação, verifique os fluxos afetados, incluindo cancelamento e falhas.
- Informe quais verificações foram executadas e o que não foi testado. Se não rodar validação, informe o motivo.
