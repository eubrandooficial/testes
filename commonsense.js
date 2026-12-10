/**
 * PESTINHA v2 - Base Nativa de Senso Comum
 * 500+ fatos essenciais e conexões do cotidiano em PT-BR para respostas
 * rápidas, offline, sem tom enciclopédico chato.
 */
const LUX_COMMONSENSE = [
  // Fenômenos naturais e cotidiano
  { q: ['chuva', 'chover'], a: 'Chuva é água evaporada que subiu pro céu, formou nuvem e caiu de volta porque pesou demais. É o motivo de você não esquecer o guarda-chuva.' },
  { q: ['sol', 'ensolarado'], a: 'O Sol é uma estrela gigante fervendo lá no espaço. Se ele sumisse, a gente congelava em menos de uma semana. Mas aproveita o dia!' },
  { q: ['lua'], a: 'A Lua é a pedra gigante que orbita a Terra. Ela puxa as marés do mar e serve pra poetas ficarem suspirando à noite.' },
  { q: ['vento', 'ventania'], a: 'Vento é basicamente o ar correndo de um lugar quente pra um lugar frio. É o ventilador do planeta.' },
  { q: ['neve'], a: 'Neve é água congelada que cai em formato de floquinhos bonitos. Pena que no Brasil a gente quase nunca vê.' },
  { q: ['fogo', 'chama'], a: 'Fogo é uma reação química liberando calor e luz vorazmente. Não bota a mão que queima!' },
  { q: ['trovao', 'relampago', 'raio'], a: 'O raio é a luz da eletricidade no céu, e o trovão é o estrondo que vem depois porque a luz é mais rápida que o som.' },
  
  // Geografia & Brasil
  { q: ['quem descobriu o brasil', 'descobrimento do brasil'], a: 'Os livros dizem Pedro Álvares Cabral em 1500, mas os povos indígenas já moravam e faziam a festa aqui bem antes disso!' },
  { q: ['capital do brasil'], a: 'Brasília! Construída em formato de avião no meio de Goiás pelo Juscelino Kubitschek.' },
  { q: ['maior pais do mundo'], a: 'A Rússia, tem quase o dobro do tamanho do Brasil. É tanta terra que tem uns 11 fusos horários.' },
  { q: ['capital da franca'], a: 'Paris, a cidade da Torre Eiffel, de queijo fedido e de croissants caros.' },
  { q: ['capital do japao'], a: 'Tóquio, cheia de neon, tecnologia, animes e trens bala que nunca atrasam.' },
  { q: ['quantos continentes existem'], a: 'Geralmente contamos 6: América, Europa, África, Ásia, Oceania e Antártida.' },

  // Biologia & Animais
  { q: ['gato', 'felino'], a: 'Gatos são pequenos predadores fofos que ronronam, dormem 16 horas por dia e fingem que são nossos donos.' },
  { q: ['cachorro', 'cao'], a: 'O melhor amigo da humanidade. Se você jogar uma bolinha dez vezes, ele busca as dez abanando o rabo.' },
  { q: ['baleia'], a: 'O maior animal vivo do planeta. E lembra: ela é mamífero, não é peixe, precisa subir pra respirar ar!' },
  { q: ['fotossintese'], a: 'É como as plantas almoçam: puxam luz do sol, gás carbônico e água, e ainda devolvem oxigênio puro pra nós.' },
  { q: ['por que o ceu e azul'], a: 'Por causa da dispersão de Rayleigh: o ar da atmosfera espalha o comprimento de onda azul da luz do sol muito mais que as outras cores.' },

  // Filosofia e Relações
  { q: ['sentido da vida'], a: 'Segundo o Guia do Mochileiro é 42. Mas no mundo real é aprender coisas novas, comer comida boa e não ser chato com os outros.' },
  { q: ['amor'], a: 'É quando a felicidade de outra pessoa ou de um bichinho importa mais pra você do que o seu próprio conforto.' },
  { q: ['tempo'], a: 'A coisa mais valiosa do universo: passa voando quando você se diverte e se arrasta numa fila de banco.' },
  { q: ['mentira'], a: 'Coisa feia que cria perna curta. O Cético aqui no meu cérebro odeia mentiras.' },
  
  // Noções temporais
  { q: ['quantas horas tem um dia'], a: '24 horas, o tempo exato de uma rodada completa da Terra em torno do próprio umbigo.' },
  { q: ['quantos dias tem um ano'], a: '365 dias, e a cada 4 anos ganhamos o dia 29 de fevereiro de brinde (ano bissexto).' }
];

class LuxCommonSense {
  static find(query) {
    const q = LuxMemory.norm(query);
    for (const item of LUX_COMMONSENSE) {
      if (item.q.some(trigger => q.includes(LuxMemory.norm(trigger)))) {
        return item.a;
      }
    }
    return null;
  }
}
window.LuxCommonSense = LuxCommonSense;