// Valores que mudam a sensação de controlar o André. Metros, segundos e m/s.
export const ANDAR = {
  agachado: 1.6, passo: 3, corrida: 6.4,
  arranque: 16, arranqueCorrendo: 13, freio: 22, noAr: 6,      // m/s²
  pulo: 6.6, gravidade: 20,
  memoriaPulo: 0.13, tolerancia: 0.1,                          // botão apertado antes de tocar o chão · pulo logo depois da beirada
  degrau: 0.75,                                                // sobe andando
  mureta: 1.2, larguraMureta: 3, tempoMureta: 0.42,            // correndo contra ela, passa por cima
  quedaLivre: 4, danoQueda: 12,                                // metros sem machucar · pontos por metro além disso
  presoCarro: 3,                                               // segundos empurrando uma parede até o carro ser posto em lugar livre
};
