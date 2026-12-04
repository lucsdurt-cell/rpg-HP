/**
 * Magia dos sete livros (etapa 7D): disciplinas, feitiços, poções, ingredientes e plantas.
 * Descrições ORIGINAIS e resumidas; encantamentos e nomes da tradução brasileira, conferidos no
 * texto. Complexidade e dificuldade são ESTIMATIVAS do RPG (1–10), nunca dados oficiais. Nenhum
 * feitiço funciona no motor ainda (`future-stage`): a etapa de magia praticável é posterior.
 */
import { generic, potion, spell, substance } from '../build';
import type { GenericDefinition, PotionDefinition, SpellDefinition, SubstanceDefinition } from '@/types/lore';

const B = { src: ['hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'hp7'] };
const b = (...n: number[]) => ({ src: n.map((x) => `hp${x}`) });
const UNFORGIVABLE = 'Maldição Imperdoável: usar contra um ser humano dá prisão perpétua em Azkaban.';

export const DISCIPLINES: GenericDefinition[] = [
  generic('discipline', { id: 'disc.charms', display: 'Feitiços', areas: ['charms'], points: ['levitação', 'convocação', 'feitiços de proteção', 'feitiços domésticos'], summary: 'Magia que acrescenta propriedades a algo sem mudar sua natureza. Professor nos livros: Fílio Flitwick.', p: B }),
  generic('discipline', { id: 'disc.transfiguration', display: 'Transfiguração', areas: ['transfiguration'], points: ['transformar objetos', 'fazer sumir', 'conjurar', 'animagia'], summary: 'Magia de mudar a forma e a natureza das coisas; das matérias mais difíceis e exigentes. Professora: Minerva McGonagall.', p: B }),
  generic('discipline', { id: 'disc.potions', display: 'Poções', areas: ['potions', 'alchemy'], points: ['preparo preciso', 'ingredientes', 'antídotos'], summary: 'Preparo de misturas mágicas, que exige precisão e paciência. Professores: Severo Snape e, a partir de 1996, Horácio Slughorn.', p: B }),
  generic('discipline', { id: 'disc.herbology', display: 'Herbologia', areas: ['herbology'], points: ['cultivo nas estufas', 'plantas perigosas'], summary: 'Estudo e cultivo de plantas mágicas, nas estufas. Professora: Pomona Sprout.', p: B }),
  generic('discipline', { id: 'disc.defense', display: 'Defesa Contra as Artes das Trevas', areas: ['defense', 'dueling'], points: ['feitiços defensivos', 'criaturas das trevas', 'contrafeitiços'], summary: 'Proteção contra magia e criaturas das trevas. Nos livros, o cargo nunca dura mais de um ano com o mesmo professor.', p: B }),
  generic('discipline', { id: 'disc.care-of-creatures', display: 'Trato das Criaturas Mágicas', areas: ['creatures'], points: ['manejo seguro', 'cuidados e alimentação'], summary: 'Matéria optativa a partir do terceiro ano; Hagrid assume em 1993.', p: b(3, 4, 5) }),
  generic('discipline', { id: 'disc.divination', display: 'Adivinhação', points: ['folhas de chá', 'bola de cristal', 'quiromancia', 'astros'], summary: 'Matéria optativa de prever o futuro, considerada imprecisa por muitos. Professores: Sibila Trelawney e Firenze.', p: b(3, 5) }),
  generic('discipline', { id: 'disc.arithmancy', display: 'Aritmancia', areas: ['arithmancy'], summary: 'Matéria optativa sobre as propriedades mágicas dos números.', p: b(3) }),
  generic('discipline', { id: 'disc.ancient-runes', display: 'Runas Antigas', areas: ['runes'], summary: 'Matéria optativa de tradução de runas e textos mágicos antigos.', p: b(3, 5, 7) }),
  generic('discipline', { id: 'disc.muggle-studies', display: 'Estudo dos Trouxas', areas: ['muggle-studies'], summary: 'Matéria optativa sobre a vida dos trouxas, vista de fora.', p: b(3, 7) }),
  generic('discipline', { id: 'disc.history-of-magic', display: 'História da Magia', areas: ['history-of-magic'], summary: 'Aulas do professor Binns, um fantasma famoso por fazer a turma dormir.', p: B }),
  generic('discipline', { id: 'disc.astronomy', display: 'Astronomia', areas: ['astronomy'], summary: 'Estudo dos astros, com aulas à meia-noite no alto da Torre de Astronomia.', p: B }),
  generic('discipline', { id: 'disc.apparition', display: 'Aparatação', points: ['destino, determinação e deliberação', 'risco de estrunchar'], summary: 'Transporte instantâneo; exige licença do Ministério a partir dos 17 anos, com curso opcional no sexto ano.', p: b(6) }),
  generic('discipline', { id: 'disc.mind-magic', display: 'Oclumência e Legilimência', areas: ['mind-magic'], summary: 'Ler a mente alheia (Legilimência) e proteger a própria (Oclumência); magia rara e obscura.', p: b(5, 6) }),
  generic('discipline', { id: 'disc.dark-arts', display: 'Artes das Trevas', summary: 'Magia feita para ferir, dominar ou matar. Estudada em Durmstrang; temida e em parte proibida na Grã-Bretanha.', p: B }),
];

const s = (cat: SpellDefinition['category'], id: string, display: string, incantation: string | null, cx: number, summary: string, extra: Partial<Parameters<typeof spell>[1]> = {}) =>
  spell(cat, { id: `spell.${id}`, display, incantation, cx, summary, p: B, ...extra });

export const SPELLS: SpellDefinition[] = [
  s('charm', 'levitation', 'Feitiço de Levitação', 'Wingardium Leviosa', 2, 'Faz um objeto flutuar e se mover no ar. Ensinado no primeiro ano; a pronúncia e o movimento da varinha precisam ser exatos.', { p: b(1) }),
  s('charm', 'unlocking', 'Feitiço para abrir fechaduras', 'Alohomora', 2, 'Destranca portas e fechaduras comuns.', { limitations: ['não abre portas protegidas por magia mais forte'], p: b(1) }),
  s('charm', 'wand-light', 'Feitiço da luz', 'Lumos', 1, 'Acende uma luz na ponta da varinha; "Nox" apaga.', { p: b(2, 3, 5, 7) }),
  s('charm', 'summoning', 'Feitiço Convocatório', 'Accio', 4, 'Faz um objeto voar até quem o chama, mesmo de longe.', { limitations: ['exige concentração no objeto'], p: b(4) }),
  s('charm', 'mending', 'Feitiço de reparo', 'Reparo', 2, 'Conserta objetos quebrados.', { limitations: ['não conserta varinhas quebradas'], p: b(1, 4, 6, 7) }),
  s('charm', 'water', 'Feitiço da água', 'Aguamenti', 3, 'Faz jorrar água da varinha.', { p: b(6, 7) }),
  s('charm', 'fire', 'Feitiço do fogo', 'Incendio', 3, 'Conjura fogo.', { p: b(4) }),
  s('charm', 'severing', 'Feitiço de corte', 'Diffindo', 3, 'Corta ou rasga um objeto.', { p: b(4, 6) }),
  s('charm', 'engorgement', 'Feitiço para aumentar', 'Engorgio', 3, 'Faz algo crescer de tamanho.', { p: b(4) }),
  s('charm', 'amplifying', 'Feitiço para amplificar a voz', 'Sonorus', 2, 'Amplifica a voz de quem fala; "Quietus" desfaz.', { p: b(4) }),
  s('charm', 'muffliato', 'Abaffiato', 'Abaffiato', 4, 'Enche os ouvidos de quem está perto com um zumbido, para conversar sem ser ouvido. Inventado pelo Príncipe Mestiço.', { p: b(6) }),
  s('charm', 'point-me', 'Feitiço Orientador', 'Me Oriente', 2, 'Faz a varinha apontar para o norte.', { p: b(4) }),
  s('charm', 'portkey', 'Feitiço de chave de portal', 'Portus', 6, 'Transforma um objeto comum em chave de portal.', { legal: 'Chaves de portal são controladas pelo Ministério.', p: b(5) }),
  s('charm', 'confundus', 'Feitiço Confundus', 'Confundo', 5, 'Confunde a mente de quem é atingido.', { p: b(4, 7) }),
  s('charm', 'disillusionment', 'Feitiço da Desilusão', null, 6, 'Faz a pessoa assumir a cor e a textura do que está atrás dela, quase como um camaleão.', { p: b(5, 7) }),
  s('charm', 'fidelius', 'Feitiço Fidelius', null, 9, 'Esconde um segredo dentro de uma pessoa, o fiel do segredo; ninguém encontra o lugar a não ser que ele conte.', { risks: ['depende da lealdade do fiel do segredo'], p: b(3, 5, 7) }),
  s('charm', 'patronus', 'Feitiço do Patrono', 'Expecto Patronum', 8, 'Conjura um guardião feito de sentimentos felizes que repele dementadores; o corpóreo tem forma de animal.', { prerequisites: ['uma lembrança realmente feliz'], limitations: ['muito difícil para bruxos jovens'], disciplineId: 'disc.defense', p: b(3, 5, 7) }),
  s('defensive', 'disarming', 'Feitiço para Desarmar', 'Expelliarmus', 3, 'Arranca a varinha (ou o que estiver na mão) do adversário.', { disciplineId: 'disc.defense', p: b(2, 4, 5, 7) }),
  s('defensive', 'stunning', 'Feitiço Estuporante', 'Estupefaça', 4, 'Deixa o alvo inconsciente; "Enervate" desperta.', { disciplineId: 'disc.defense', p: b(4, 5) }),
  s('defensive', 'shield', 'Feitiço Escudo', 'Protego', 5, 'Cria uma barreira invisível que desvia feitiços menores.', { limitations: ['não detém as Maldições Imperdoáveis'], disciplineId: 'disc.defense', p: b(4, 5) }),
  s('defensive', 'impediment', 'Azaração de Impedimento', 'Impedimenta', 4, 'Detém ou retarda quem avança.', { disciplineId: 'disc.defense', p: b(4, 5) }),
  s('defensive', 'reductor', 'Feitiço Redutor', 'Reducto', 5, 'Explode objetos sólidos.', { disciplineId: 'disc.defense', p: b(4, 5) }),
  s('defensive', 'full-body-bind', 'Feitiço do Corpo Preso', 'Petrificus Totalus', 3, 'Trava o corpo inteiro da vítima, que cai dura.', { disciplineId: 'disc.defense', p: b(1, 5, 6) }),
  s('defensive', 'boggart-banishing', 'Feitiço contra bicho-papão', 'Riddikulus', 3, 'Obriga o bicho-papão a assumir uma forma ridícula; o riso o derrota.', { disciplineId: 'disc.defense', p: b(3, 5) }),
  s('counter', 'finite', 'Contrafeitiço geral', 'Finite Incantatem', 3, 'Encerra os efeitos de feitiços em andamento.', { p: b(2, 5) }),
  s('jinx', 'tickling', 'Feitiço das Cócegas', 'Rictusempra', 2, 'Provoca cócegas incontroláveis.', { p: b(2) }),
  s('jinx', 'dancing', 'Feitiço da dança', 'Tarantallegra', 2, 'Faz as pernas dançarem sem controle.', { p: b(2, 5) }),
  s('jinx', 'levicorpus', 'Levicorpus', 'Levicorpus', 4, 'Pendura a vítima de cabeça para baixo pelo tornozelo; "Liberacorpus" desfaz. Inventado pelo Príncipe Mestiço.', { p: b(5, 6) }),
  s('hex', 'furnunculus', 'Azaração dos furúnculos', 'Furnunculus', 3, 'Cobre a vítima de furúnculos.', { p: b(4) }),
  s('hex', 'densaugeo', 'Azaração dos dentes', 'Densaugeo', 3, 'Faz os dentes crescerem sem parar.', { p: b(4) }),
  s('offensive', 'serpensortia', 'Feitiço da serpente', 'Serpensortia', 5, 'Conjura uma cobra.', { p: b(2) }),
  s('curse', 'sectumsempra', 'Sectumsempra', 'Sectumsempra', 7, 'Abre cortes profundos como se fossem de espada invisível. Inventado pelo Príncipe Mestiço; tem contrafeitiço.', { risks: ['pode matar por perda de sangue'], disciplineId: 'disc.dark-arts', p: b(6, 7) }),
  s('curse', 'killing-curse', 'Maldição da Morte', 'Avada Kedavra', 10, 'Lampejo verde que mata na hora, sem marca; não há contrafeitiço conhecido.', { legal: UNFORGIVABLE, risks: ['exige intenção real de matar'], disciplineId: 'disc.dark-arts', p: b(4, 7) }),
  s('curse', 'cruciatus', 'Maldição Cruciatus', 'Crucio', 9, 'Provoca dor insuportável; o uso prolongado destrói a mente.', { legal: UNFORGIVABLE, risks: ['exige desejo real de causar dor'], disciplineId: 'disc.dark-arts', p: b(4, 5, 7) }),
  s('curse', 'imperius', 'Maldição Imperius', 'Imperio', 9, 'Domina a vontade da vítima; pode ser resistida por quem tem muita força de vontade.', { legal: UNFORGIVABLE, disciplineId: 'disc.dark-arts', p: b(4, 7) }),
  s('curse', 'dark-mark', 'Marca Negra (conjuração)', 'Morsmordre', 8, 'Conjura no céu a caveira com uma serpente saindo da boca, símbolo dos Comensais da Morte.', { disciplineId: 'disc.dark-arts', p: b(4, 6) }),
  s('mind', 'memory-charm', 'Feitiço da Memória', 'Obliviate', 6, 'Apaga lembranças específicas.', { risks: ['mal feito, danifica a memória de forma permanente'], p: b(2, 7) }),
  s('mind', 'legilimens', 'Legilimência', 'Legilimens', 9, 'Penetra a mente de outra pessoa e vê lembranças e emoções.', { disciplineId: 'disc.mind-magic', p: b(5) }),
  s('concealment', 'homenum-revelio', 'Feitiço revelador de pessoas', 'Homenum Revelio', 5, 'Revela se há pessoas por perto.', { p: b(7) }),
  s('healing', 'episkey', 'Feitiço curativo simples', 'Episkey', 4, 'Cura ferimentos pequenos, como um nariz quebrado.', { p: b(6) }),
  s('utility', 'priori-incantatem', 'Feitiço Reverso', 'Prior Incantato', 5, 'Faz uma varinha mostrar os últimos feitiços que lançou.', { p: b(4) }),
  s('transfiguration', 'vanishing', 'Feitiço de Desaparecimento', null, 6, 'Faz um objeto ou ser sumir; dos assuntos dos N.O.M.s de Transfiguração.', { disciplineId: 'disc.transfiguration', p: b(5) }),
  s('protection', 'piertotum', 'Piertotum Locomotor', 'Piertotum Locomotor', 8, 'Anima estátuas e armaduras para que lutem como defensores.', { p: b(7) }),
];

export const POTIONS: PotionDefinition[] = [
  potion({ id: 'potion.polyjuice', display: 'Poção Polissuco', dif: 8, summary: 'Faz quem bebe assumir a aparência de outra pessoa por cerca de uma hora; leva um mês para ficar pronta.', effects: ['transformação física completa em outra pessoa'], risks: ['com pelo de animal, transforma em animal'], ingredients: ['ingredient.lacewing-flies', 'ingredient.boomslang-skin'], p: b(2, 4, 7) }),
  potion({ id: 'potion.veritaserum', display: 'Veritaserum', aliases: ['Poção da Verdade'], dif: 9, summary: 'Três gotas fazem a pessoa dizer a verdade; uso controlado pelo Ministério.', legal: 'Uso controlado por normas rígidas do Ministério.', p: b(4, 5) }),
  potion({ id: 'potion.felix-felicis', display: 'Felix Felicis', aliases: ['sorte líquida'], dif: 9, summary: 'Poção da sorte: por algumas horas, tudo tende a dar certo.', risks: ['em excesso provoca imprudência e excesso de confiança'], legal: 'Proibida em competições e provas.', p: b(6) }),
  potion({ id: 'potion.amortentia', display: 'Amortentia', dif: 8, summary: 'A poção do amor mais poderosa: cria obsessão, não amor de verdade; cada um sente nela um cheiro diferente.', risks: ['paixão obsessiva'], p: b(6) }),
  potion({ id: 'potion.draught-of-living-death', display: 'Poção do Morto-Vivo', dif: 8, summary: 'Sonífero tão forte que parece morte.', ingredients: ['ingredient.asphodel', 'ingredient.wormwood'], p: b(1, 6) }),
  potion({ id: 'potion.wolfsbane', display: 'Poção de Acônito', aliases: ['Poção Mata-cão'], dif: 9, summary: 'Permite que um lobisomem mantenha a mente humana durante a transformação; precisa ser tomada na semana anterior à lua cheia.', p: b(3) }),
  potion({ id: 'potion.skele-gro', display: 'Esquelesce', dif: 6, summary: 'Faz ossos crescerem de novo durante a noite, com muita dor.', p: b(2) }),
  potion({ id: 'potion.pepperup', display: 'Poção Revigorante', dif: 3, summary: 'Cura resfriados; quem toma solta fumaça pelas orelhas por algumas horas.', p: b(2) }),
  potion({ id: 'potion.ageing', display: 'Poção para Envelhecer', dif: 5, summary: 'Envelhece quem bebe; a dose define quantos anos.', p: b(4) }),
  potion({ id: 'potion.draught-of-peace', display: 'Poção da Paz', dif: 6, summary: 'Acalma a ansiedade; feita errado, faz dormir profundamente ou para sempre.', p: b(5) }),
  potion({ id: 'potion.sleeping', display: 'Poção do Sono', dif: 4, summary: 'Faz dormir sem sonhos.', p: b(2, 5) }),
  potion({ id: 'potion.mandrake-restorative', display: 'Restaurador de Mandrágora', dif: 7, summary: 'Desfaz a petrificação; feita com mandrágoras maduras.', ingredients: ['plant.mandrake'], p: b(2) }),
  potion({ id: 'potion.boil-cure', display: 'Poção para curar furúnculos', dif: 2, summary: 'Primeira poção do primeiro ano; mal feita, derrete o caldeirão e dá furúnculos.', ingredients: ['ingredient.porcupine-quills'], p: b(1) }),
];

export const SUBSTANCES: SubstanceDefinition[] = [
  substance('ingredient', { id: 'ingredient.bezoar', display: 'Bezoar', source: 'animal', rarity: 'uncommon', summary: 'Pedra tirada do estômago de uma cabra que salva da maioria dos venenos.', uses: ['antídoto universal para a maioria dos venenos'], p: b(1, 6) }),
  substance('ingredient', { id: 'ingredient.lacewing-flies', display: 'Hemeróbios', source: 'animal', rarity: 'common', summary: 'Ingrediente da Poção Polissuco, cozido por três semanas.', uses: ['Poção Polissuco'], p: b(2) }),
  substance('ingredient', { id: 'ingredient.boomslang-skin', display: 'Pele de ararambóia', source: 'animal', rarity: 'rare', summary: 'Ingrediente raro da Poção Polissuco.', uses: ['Poção Polissuco'], p: b(2, 4) }),
  substance('ingredient', { id: 'ingredient.porcupine-quills', display: 'Espinhos de porco-espinho', source: 'animal', rarity: 'common', summary: 'Ingrediente que não pode entrar antes de tirar o caldeirão do fogo.', p: b(1) }),
  substance('plant', { id: 'ingredient.asphodel', display: 'Asfódelo', rarity: 'common', summary: 'Raiz usada no sonífero mais forte que existe.', uses: ['Poção do Morto-Vivo'], p: b(1) }),
  substance('plant', { id: 'ingredient.wormwood', display: 'Losna', rarity: 'common', summary: 'Erva amarga que, com o asfódelo, faz a Poção do Morto-Vivo.', uses: ['Poção do Morto-Vivo'], p: b(1) }),
  substance('plant', { id: 'plant.mandrake', display: 'Mandrágora', rarity: 'uncommon', summary: 'Planta com raiz em forma de bebê cujo grito é mortal quando adulta; base do restaurador de petrificados.', risks: ['o grito de uma adulta mata; o de uma jovem desmaia'], uses: ['Restaurador de Mandrágora'], p: b(2) }),
  substance('plant', { id: 'plant.devils-snare', display: 'Visgo do Diabo', rarity: 'uncommon', summary: 'Planta que estrangula quem se debate; detesta luz e calor.', risks: ['estrangulamento'], p: b(1, 5) }),
  substance('plant', { id: 'plant.dittany', display: 'Ditamno', rarity: 'uncommon', summary: 'Erva cuja essência fecha ferimentos recentes.', uses: ['essência de ditamno para ferimentos'], p: b(7) }),
  substance('plant', { id: 'plant.gillyweed', display: 'Guelricho', rarity: 'rare', summary: 'Erva que dá guelras e pés de pato por cerca de uma hora.', uses: ['respirar debaixo d’água'], p: b(4) }),
  substance('plant', { id: 'plant.whomping-willow', display: 'Salgueiro Lutador (espécie)', rarity: 'rare', summary: 'Árvore que golpeia quem chega perto.', risks: ['golpes violentos'], p: b(2, 3) }),
];
