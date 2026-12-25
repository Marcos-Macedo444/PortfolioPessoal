# Marcos Macêdo • Portfólio 3D

Site em [marcosmacedo.dev](https://marcosmacedo.dev). A abertura dura cerca de 5 segundos: uma linha de luz abre uma faixa azul, o MM se monta, o nome se escreve e as portas revelam o site.

## Rodar no computador

Use Node 22 ou superior. Para uma instalação nova, execute `npm ci`. Execute `npm run dev` e abra [a prévia local](http://localhost:5191/). O comando `npm run build` grava o site em `dist`. O formulário local oferece a opção de abrir o aplicativo de e-mail.

## Editar a cena

- A abertura é só HTML e CSS e fica no topo de `index.html` (blocos `<style>` e `<div class="abertura">`), para começar antes de qualquer script. O tempo total é `ATE`, em `src/main.js`.
- Ela usa `public/scene/luz.webp` (a luz azul) e `public/scene/nome.woff2` (só as letras do nome: se o nome mudar, a fonte precisa ser refeita).
- Cores: o site é vermelho. O azul fica na abertura e o verde só nas passagens (partículas trocando de forma e a fechadura dos projetos).
- O atalho Esc e a rolagem seguem disponíveis. Não há botão de pular. A página respeita a preferência de movimento reduzido.

## Imagens

- As capas de quatro projetos foram geradas no ChatGPT e aparecem no site com o aviso "Imagem ilustrativa". A do Sorteio de Times é a tela real.

## Onde mexer

| O quê | Arquivo |
|---|---|
| Textos, projetos e links | `src/content.js` (e o mesmo texto em `index.html`, lido por buscadores e leitores de tela) |
| Ordem e duração das cenas | `src/timeline.js` |
| Formas das partículas | `src/shapes.js` e `src/portrait/shaders.js` |
| Abertura | `index.html` e `revelar()` em `src/main.js` |
| Portões dos projetos (a tela se abre e a câmera passa) | `src/gallery.js` e `src/gallery/shader.js` |
| Menu, formulário, mapa e painel de projeto | `src/ui.js` |
| Cores e layout | `src/style.css` |
| Envio de e-mail | `api/contact.js` |
| Endereço do site | `index.html`, `public/robots.txt`, `public/sitemap.xml` |

O script pequeno no topo de `index.html` é liberado por um código (`sha256-...`) em `vercel.json`. Se ele mudar, o navegador mostra o código novo no console e é preciso trocar lá.

Sem WebGL, sem JavaScript ou com `?texto` no endereço, o site vira uma página comum. Quem pede menos movimento no sistema recebe a versão calma.

