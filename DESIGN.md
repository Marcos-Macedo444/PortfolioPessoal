# Conexões em movimento

Marcos Macêdo: redes, infraestrutura, NOC, segurança defensiva e automação.

## Direção

MM // OS: o portfólio como um centro de operações. Vidro escuro, grade de fundo, grão de filme e varredura sutil (camada fixa `Ambient`, só CSS), tipografia display grande com gradiente, rótulos e dados em monoespaçada. Textos do conteúdo são preservados integralmente; só estrutura, layout e movimento mudaram.

- Abertura: sequência de boot (linhas de terminal + barra de progresso) enquanto o MM oficial se monta; revelação aos 5,6s e conclusão aos 6s, uma vez por sessão, dispensada por âncora, histórico, pausa e movimento reduzido.
- Hero: arte de luz líquida (Higgsfield) ao fundo com parallax do cursor e uma varredura de luz, só transform/opacity; o nome "Macêdo" é a janela dessa luz (background-clip). "Acelerar" aproxima e intensifica a luz. Sem WebGL nem vídeo no topo. Painel com relógio real de Vitória.
- Conexões em movimento: constelação de partículas em cinco atos (descrita abaixo), terminando no trilho da Trajetória.
- Trajetória: cards de vidro com identificador de log; o trilho se acende com a rolagem e cada nó brilha ao ser alcançado.
- Sobre: retrato em moldura holográfica (cantoneiras, grade, feixe de varredura, revelação por recorte).
- Projetos: destaque como janela de navegador com a URL real; demais em moldura de terminal com capas animadas em SVG; holofote e inclinação 3D em ponteiros finos.
- Hack27: transição glitch entre fotos, miniaturas navegáveis, RED BOOST em contorno e gradiente.
- Tecnologias: letreiro contínuo de competências e grupos como unidades de rack com LEDs.
- Filosofia: leitura guiada pela rolagem, palavra por palavra.
- Contato: formulário em janela de terminal; mesma API, validação e mensagens.
- Rodapé: letreiro grande em contorno com varredura de luz.
- Cursor: ponto e anel de mira em ponteiros finos; botões marcados como magnéticos acompanham o cursor.

## Conteúdo e preservação

Cargo: Técnico de Networking I — NOC, Vision Cybersecurity, tempo integral, setembro de 2026 — atual, Vitória/ES. Estágio preservado como anterior, sem inventar datas ausentes no histórico. Não existe currículo, diploma ou certificado para download no repositório. Os cinco projetos, canais de contato, API Resend, âncoras e busca de navegação são preservados. Percentuais de competência e contadores sem comprovação deixam de ser elementos de apresentação.

## Referências consultadas

- [Seas](https://seasgeosciences.com/): hierarquia entre áreas de serviço e narrativa espacial como direção; leitura de conteúdo disponível, sem afirmar observação de sua animação.
- [Ashfall / Carnilove](https://ashfall.studio/work/carnilove/): tipografia e regras de identidade que atravessam formatos. Sem copiar ativos ou código.
- Carnilove ao vivo, Daiki Fujita e Awwwards: acesso pelo leitor web indisponível nesta sessão; briefing suficiente para continuar.
- [Motion useScroll](https://motion.dev/docs/react-use-scroll), [animações eficientes](https://web.dev/articles/animations-guide), [Web Vitals](https://web.dev/articles/vitals).
- [Hyperspeed / React Bits](https://reactbits.dev/backgrounds/hyperspeed), incorporado como base real, não como iframe ou vídeo.

## Validação

Metas: LCP ≤2,5s, CLS ≤0,1, INP de campo p75 ≤200ms e transferência inicial ≤1MB. O orçamento anterior de 250KB de JS total continua como referência; com a cena, o relatório separa shell, módulo 3D e soma real, sem excluir o que carrega na entrada. Alvo adicional do módulo: ≤300KB gzip, ≤40 draw calls e ≤60 mil triângulos. Medições locais não representam dados de campo ou aparelhos físicos.

Evidências da rodada atual em .tmp/refinement, fora do Git; relatório em docs/refinement-validation.md. docs/connections-validation.md registra a primeira sequência com projetos, substituída pelo nó nesta rodada. docs/hyperspeed-validation.md registra a abertura anterior; docs/redesign-validation.md registra o redesign histórico.

## Desempenho

Seções abaixo da dobra usam `content-visibility: auto` (não renderizam nem animam fora da tela). Sem `backdrop-filter` em elementos grandes, brilhos de fundo por gradiente (sem blur animado), pulsos em `transform`, cursor sem loop ocioso. Constelação com 11 mil partículas e DPR máximo 1,25.
