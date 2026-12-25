// Valores de equilíbrio do mundo aberto, todos num só lugar.
export const TUNE = {
  startMoney: 12,
  regenDelay: 7, regenRate: 6,           // s sem apanhar · pontos/s
  guardDamage: 11, banditDamage: 9,
  crimes: { hit: 1, trample: 1, steal: 2, hitGuard: 2, break: 0.34 },
  witnessR: 24, guardSeeR: 34,
  loseTime: 9, decayTime: 5,             // s fora da vista · s por nível
  searchR: 26, searchCone: 65,           // raio da busca em volta do último lugar em que viram você · meio ângulo da visão enquanto procuram
  squadAt: 2, ridersAt: 4,
  fine: 0.3, fineMax: 60,                // parte dos denários perdida na prisão
  robbed: 0.35,                          // parte levada pelos salteadores
  restitution: 8,                        // denários por nível de suspeita (Zaqueu)
  prices: { pao: 1, hospedaria: 2, sandalias: 20, jumento: 25, camelo: 50, cavalo: 70 },
  delivery: { base: 4, perMeter: 0.016, speed: 4.6, slack: 25 },
  rent: 4,
  sheep: 10, fish: 2, vineyard: 8, race: 25, bandits: 15, samaritanCost: 2,
  timeSpeed: 1 / 900,
};
