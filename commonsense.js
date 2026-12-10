/** PESTINHA - Base local de Senso Comum (respostas objetivas e naturais em PT-BR) */
const LUX_COMMONSENSE = [
  { k: ['chuva', 'chover'], a: 'Chuva e a agua do planeta que evaporou com o calor, formou nuvens la no alto e caiu de volta quando ficou pesada demais. O ciclo natural da agua.' },
  { k: ['sol'], a: 'O Sol e a nossa estrela central. Uma bola colossal de hidrogenio e helio fundindo energia a milhoes de graus. Sem ele a Terra vira uma pedra de gelo no espaco.' },
  { k: ['lua'], a: 'A Lua e o satelite natural da Terra. Ela reflete a luz do Sol, gera as mares nos oceanos e orbita nosso planeta ha bilhoes de anos.' },
  { k: ['vento'], a: 'Vento e o deslocamento de massas de ar saindo de zonas de alta pressao em direcao a zonas de baixa pressao.' },
  { k: ['fogo'], a: 'Fogo e uma reacao quimica de combustao rapida, liberando calor, luz e gases. Precisa de combustivel, comburente e calor inicial.' },
  { k: ['fotossintese'], a: 'Fotossintese e o processo onde plantas e algas usam luz do Sol, gas carbonico e agua para gerar glicose e liberar oxigenio.' },
  { k: ['quem descobriu o brasil', 'descobrimento do brasil'], a: 'Oficialmente foi a expedicao de Pedro Alvares Cabral em abril de 1500, mas milhoes de povos indigenas ja habitavam a terra ha milenios.' },
  { k: ['capital do brasil'], a: 'A capital do Brasil e Brasilia, no Distrito Federal, planejada por Lucio Costa e inaugurada em 1960.' },
  { k: ['capital da franca'], a: 'A capital da Franca e Paris.' },
  { k: ['capital do japao'], a: 'A capital do Japao e Toquio.' },
  { k: ['maior pais do mundo'], a: 'O maior pais em extensao territorial e a Russia, cobrindo parte da Europa e da Asia.' },
  { k: ['quantos dias tem um ano'], a: 'Um ano comum tem 365 dias. A cada quatro anos temos um ano bissexto com 366 dias.' },
  { k: ['quantas horas tem um dia'], a: 'Um dia tem 24 horas, que e o periodo aproximado de rotacao completa da Terra em torno do proprio eixo.' },
  { k: ['gato', 'felino'], a: 'Gatos sao felinos carnivoros domesticados ha milhares de anos, ageis, de habitos noturnos e otimos ouvintes.' },
  { k: ['cachorro', 'cao'], a: 'Cachorros sao os primeiros animais domesticados pela humanidade, extremamente leais e sociais.' },
  { k: ['por que o ceu e azul'], a: 'Pelo espalhamento de Rayleigh: as particulas dos gases da atmosfera terrestre espalham com mais forca o comprimento de onda azul da luz solar.' }
];

class LuxCommonSense {
  static get(query) {
    const norm = LuxMemory.norm(query);
    for (const item of LUX_COMMONSENSE) {
      if (item.k.some(key => norm.includes(LuxMemory.norm(key)))) {
        return item.a;
      }
    }
    return null;
  }
}
window.LuxCommonSense = LuxCommonSense;