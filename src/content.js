// Textos do site. Fonte dos fatos: repositório anterior (src/data) e fotos do Hack27.
// `img` e `src` trazem só o nome do arquivo em public/img.
// `cover`: 'captura' = tela real do projeto; 'ilustracao' = imagem gerada por IA, não é a tela do sistema.

const GITHUB = 'https://github.com/Marcos-Macedo444';

export const projects = [
  {
    id: 'football',
    story: "Entre amigos, aprendi a tirar ordem de mensagens bagunçadas.",
    learned: ["Interpretar mensagens reais, com dados misturados", "Equilibrar times pela habilidade", "Guardar dados no próprio aparelho", "Desenhar para quem usa na beira do campo"],
    img: 'football.webp',
    alt: 'Tela do Sorteio de Times Futebol, com a lista de jogadores e a configuração dos times',
    cover: 'captura',
    title: 'Sorteio de Times Futebol',
    kind: 'Aplicação web',
    summary: 'Cole a mensagem da pelada e receba times equilibrados.',
    description:
      'Feito para resolver um problema real entre amigos. O sistema lê a mensagem completa do grupo, separa os nomes do que é Pix, horário, local e regra, e sorteia os times pela habilidade de cada jogador.',
    features: [
      'Extrai os nomes direto da mensagem do grupo',
      'Classifica cada jogador de 1 a 5 estrelas',
      'Conta quem ninguém conhece como 3 estrelas',
      'Gera a mensagem pronta para o WhatsApp',
      'Exporta o resultado em PDF',
    ],
    tech: ['React', 'TypeScript', 'Vite', 'LocalStorage', 'Vercel'],
    links: [
      { label: 'Abrir o sorteio', href: 'https://sorteio-times-futebol-blond.vercel.app' },
      { label: 'Ver código no GitHub', href: `${GITHUB}/SorteioTimesFutebol` },
    ],
  },
  {
    id: 'finance-system',
    story: "Numa empresa, troquei trabalho manual por automação.",
    learned: ["Modelar fluxos financeiros", "Automatizar rotinas manuais", "Organizar dados e regras de negócio", "Empacotar a aplicação para uso local"],
    img: 'finance-system.webp',
    alt: 'Ilustração: barras de vidro vermelho formam um gráfico, com fichas de metal separadas por trilhos de luz',
    cover: 'ilustracao',
    title: 'Sistema de Gestão Financeira Empresarial',
    kind: 'Automação em Python',
    summary: 'O fechamento financeiro semanal de uma empresa, automatizado.',
    description:
      'Aplicação em Python que organiza receitas e despesas, apura o resultado e faz a divisão financeira da semana. Reduz o trabalho manual do fechamento e vira um executável para uso local.',
    features: [
      'Controla receitas e despesas',
      'Apura o resultado automaticamente',
      'Automatiza a divisão financeira',
      'Gera um executável para uso local',
    ],
    tech: ['Python'],
    links: [
      {
        label: 'Ver publicação no LinkedIn',
        href: 'https://www.linkedin.com/posts/marcos-mac%C3%AAdo_python-finanaexas-automatizaaexaeto-activity-7123007392362995712-iayb',
      },
    ],
  },
  {
    id: 'image-processing',
    story: "Nos estudos, escrevi cada filtro à mão para entender o que há por baixo.",
    learned: ["Operar imagens pixel a pixel", "Estruturar dados de imagem", "Convolução e filtros", "Raciocínio algorítmico aplicado"],
    img: 'image-processing.webp',
    alt: 'Ilustração: um olho que vai de cubos soltos, como pixels, até uma superfície lisa',
    cover: 'ilustracao',
    title: 'Processamento Digital de Imagens',
    kind: 'Algoritmos em Python',
    summary: 'Filtros de imagem escritos à mão, pixel a pixel.',
    description:
      'Projeto inspirado no curso MIT 6.009. Os cálculos principais foram implementados sem bibliotecas externas, do desfoque ao seam carving, que redimensiona a imagem preservando o que importa nela.',
    features: [
      'Desfoque, nitidez e vinheta',
      'Detecção de bordas',
      'Redimensionamento com seam carving',
      'Convolução implementada manualmente',
    ],
    tech: ['Python', 'Pillow'],
    links: [{ label: 'Ver código no GitHub', href: `${GITHUB}/ProcessamentoDeImagens` }],
  },
  {
    id: 'horas-academy',
    story: "No meio acadêmico, juntei eventos, inscrições e horas em um só fluxo.",
    learned: ["Pensar o fluxo de um produto acadêmico", "Organizar dados de eventos", "Criar para o celular"],
    img: 'horas-academy.webp',
    alt: 'Ilustração: ampulheta com areia vermelha caindo sobre certificados, ao lado de um capelo sobre livros',
    cover: 'ilustracao',
    title: 'Horas Academy',
    kind: 'Aplicativo acadêmico',
    summary: 'Eventos, inscrições e horas complementares em um só lugar.',
    description:
      'Sistema acadêmico criado para organizar as atividades que contam como horas complementares, do cadastro do evento à guarda do comprovante.',
    features: [
      'Cadastra eventos',
      'Controla inscrições',
      'Organiza comprovantes',
      'Acompanha as horas complementares',
    ],
    tech: ['JavaScript', 'React Native'],
    links: [{ label: 'Ver código no GitHub', href: `${GITHUB}/HorasAcademyFront` }],
  },
  {
    id: 'crazy-cine',
    story: "Estudando backend, liguei o servidor ao que a pessoa vê na tela.",
    learned: ["Arquitetura básica de aplicações web", "Renderizar templates", "Rotas e controllers", "Integrar backend e interface"],
    img: 'crazy-cine.webp',
    alt: 'Ilustração: projetor de cinema antigo entre poltronas de veludo vermelho',
    cover: 'ilustracao',
    title: 'Crazy Cine',
    kind: 'Projeto de estudo',
    summary: 'Um site de cinema para aprender backend com Flask.',
    description:
      'Aplicação web feita para estudar como um backend se organiza: rotas, templates, estrutura do código e a ligação entre servidor e interface.',
    features: ['Rotas web com Flask', 'Páginas geradas por templates HTML', 'Estilização própria em CSS'],
    tech: ['Python', 'Flask', 'HTML', 'CSS'],
    links: [{ label: 'Ver código no GitHub', href: `${GITHUB}/CrazyCine-Flask` }],
  },
];

export const copy = {
  meta: {
    title: 'Marcos Macêdo, técnico de redes',
    description:
      'Marcos Macêdo foi chaveiro, virou estagiário e hoje é técnico de redes. Conheça a trajetória, os projetos e a vitória em equipe no Hack27.',
  },
  hero: {
    line: 'De chaveiro a técnico de redes. Esta é a minha história.',
    hint: 'Role para começar',
  },
  manifesto: {
    title: 'Acredito que a tecnologia deve ser aplicada para resolver problemas reais.',
    text: 'Penso assim desde o meu primeiro trabalho, que nem era com computador.',
  },
  trilho: ['Chaveiro', 'Estudante', 'Estagiário', 'Técnico'],
  chave: {
    title: 'Comecei como chaveiro',
    text: 'Todo atendimento pedia o mesmo: ouvir, entender o mecanismo e encontrar uma solução responsável. Foi ali que aprendi precisão e a construir confiança.',
  },
  terminal: {
    title: 'Depois, abri o terminal',
    text: 'Fui aos fundamentos: lógica, sistemas, redes e programação. Levei junto o raciocínio prático e apliquei tudo em projetos.',
  },
  estagio: {
    title: 'Entrei na área como estagiário',
    text: 'Vi a rede por dentro e construí minha base prática em monitoramento, infraestrutura e redes.',
  },
  tecnico: {
    title: 'Hoje sou técnico de redes',
    text: 'Preparo firewalls e roteadores, acompanho a rede dos clientes e ativo novas conexões.',
    tools: 'MikroTik, FortiGate, Raspberry Pi, NAT, monitoramento',
  },
  sobre: {
    title: 'Prazer, Marcos',
    text: 'Gosto de entender como as partes se conectam: da rede ao serviço, da necessidade à solução. É nesse encontro entre operação, aprendizado e desenvolvimento que construo meu caminho.',
  },
  frentes: {
    title: 'Quatro frentes, um cabo só',
    items: [
      { name: 'Redes e infraestrutura', text: 'Equipamentos prontos para uso, monitoramento e diagnóstico de falhas.', tools: 'MikroTik, Raspberry Pi, Linux, monitoramento' },
      { name: 'Segurança de rede', text: 'Firewalls configurados, regras claras e tudo documentado.', tools: 'FortiGate, firewall, NAT, documentação técnica' },
      { name: 'Automação e dados', text: 'Scripts e integrações que organizam dados e reduzem tarefas manuais.', tools: 'Python, FastAPI, PostgreSQL, APIs, Git' },
      { name: 'Desenvolvimento', text: 'Software que transforma uma necessidade em ferramenta.', tools: 'React, TypeScript, JavaScript, Flask, React Native' },
    ],
  },
  pitch: {
    title: 'Um pitch para mais de 100 pessoas',
    text: 'No Hack27, subi sozinho para apresentar a solução da nossa equipe: uma forma gamificada de fazer treinamentos corporativos.',
  },
  trofeu: {
    title: 'E a vitória foi da equipe',
    text: 'A RED BOOST ficou em primeiro lugar no desafio Samarco, categoria ensino superior. O microfone estava comigo, mas a ideia, o trabalho e o troféu são do time inteiro.',
    photos: [
      { src: 'hack-award2.webp', alt: 'Equipe abraçada diante do telão que anuncia a RED BOOST como vencedora do desafio Samarco' },
      { src: 'hack-team.webp', alt: 'Oito integrantes da RED BOOST sorriem em volta da mesa de trabalho, com notebooks abertos' },
    ],
  },
  mapa: {
    title: 'Tudo isso me trouxe até aqui',
    text: 'Escolha um ponto para voltar a ele ou siga em frente.',
    points: ['Início', 'Chaveiro', 'Estudante', 'Estagiário', 'Técnico', 'Quem sou', 'Frentes', 'Projetos', 'Pitch', 'Vitória', 'Contato'],
  },
  contato: {
    title: 'Qual problema vamos resolver?',
    text: 'Pode escrever. Estou de olho.',
    email: 'marcosfilipe.macedo@gmail.com',
    links: [
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/marcos-mac%C3%AAdo' },
      { label: 'GitHub', href: GITHUB },
    ],
  },
};
