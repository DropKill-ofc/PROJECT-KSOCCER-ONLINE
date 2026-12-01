# PROJECT KSOCCER ONLINE

Versão web do PROJECT KSOCCER com criação de times e jogadores, banco de dados Supabase e salas online 1 x 1.

## O que foi adicionado

- Criação de clubes com nome exclusivo, sigla e cores de uniforme.
- Elenco titular de 11 jogadores, em formação 4-3-3.
- Cadastro de cada jogador: nome, camisa, posição, altura, peso, idade (8 a 18 anos), pé dominante, cor da pele, cor do cabelo e atributos.
- Nome de clube único em todo o banco; nome de jogador exclusivo em todo o jogo; número de camisa único dentro do próprio clube.
- Equipes e jogadores salvos no Supabase. Os elencos ficam visíveis aos jogadores conectados para permitir partidas; cadastre somente personagens fictícios, nunca dados pessoais de crianças reais.
- Salas 1 x 1 com código de convite por Socket.IO.
- Servidor Express pronto para Render.
- Modelos 3D, estádio, animações e partida original mantidos dentro de `public/index.html`.

## 1. Configurar o Supabase

1. Crie um projeto no Supabase.
2. Abra **SQL Editor** e execute todo o arquivo `supabase/schema.sql`.
3. No painel do projeto, abra **Authentication → Sign In / Providers** e habilite **Anonymous Sign-Ins**. O jogo cria um perfil anônimo para salvar o dono do time sem pedir e-mail ou senha.
4. Abra **Project Settings → API** e copie a **Project URL** e a chave pública **anon** (ou publishable key, se disponível para seu projeto).

> Não coloque uma `service_role` ou secret key no navegador ou no Render deste projeto. O jogo usa apenas a chave pública e as políticas RLS do SQL.

### Sobre o perfil anônimo

O Supabase mantém a sessão no navegador. Se a pessoa limpar os dados do site, sair da conta ou trocar de aparelho sem vincular um método de login, poderá perder acesso aos times que criou. Os dados continuam no banco, mas pertencem ao perfil anônimo original.

## 2. Publicar no GitHub e Render

Envie **todos os arquivos e pastas** deste projeto para a raiz de um repositório GitHub. Não envie apenas `index.html`.

No Render, crie um **Web Service** conectado ao repositório e use:

- Runtime: `Node`
- Build Command: `npm install`
- Start Command: `npm start`

Adicione estas variáveis em **Environment**:

| Key | Value |
|---|---|
| `SUPABASE_URL` | Project URL do Supabase |
| `SUPABASE_ANON_KEY` | chave pública anon / publishable do Supabase |

Depois faça o deploy. O Render define a variável `PORT` automaticamente; o servidor já usa essa porta.

Também existe um `render.yaml` com as configurações básicas do serviço.

## 3. Como jogar

1. Abra o site publicado.
2. No menu, toque em **MEU TIME**.
3. Crie o nome do clube e a sigla.
4. Cadastre os 11 titulares. A vaga e a posição são mostradas automaticamente, começando pelo goleiro.
5. Use **DESFAZER ÚLTIMO** caso precise corrigir o último jogador cadastrado.
6. Abra **ONLINE** e selecione seu time.
7. Um jogador toca em **CRIAR SALA** e compartilha o código de seis dígitos.
8. O outro seleciona seu próprio time, digita o código e toca em **ENTRAR NA SALA**.
9. A partida começa assim que o visitante entra.

Times completos também entram na seleção de clubes das partidas locais.

## 4. Estrutura

```text
PROJECT-KSOCCER-ONLINE/
├── public/
│   ├── index.html       # Jogo 3D original com integração online
│   └── online.js        # Criação de clubes, elenco, Supabase e cliente Socket.IO
├── supabase/
│   └── schema.sql       # Tabelas, índices únicos e políticas RLS
├── server.js            # Express + salas Socket.IO
├── package.json
├── render.yaml
└── README.md
```

## 5. Observações importantes

- O banco guarda clubes e jogadores; as salas ativas ficam na memória do servidor e podem ser encerradas quando ele reiniciar ou fizer novo deploy.
- A partida 1 x 1 usa o navegador do anfitrião como simulador da partida e envia estados para o visitante. É uma primeira implementação de jogo online casual, não um servidor competitivo autoritativo.
- Para a partida online, os dois jogadores precisam estar com o site aberto e ter um time completo.
- O jogo original continua disponível para partidas locais e treinamento.
