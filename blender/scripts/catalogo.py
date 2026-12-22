"""Quem é quem: aparência dos modelos de pessoas do jogo (só dados; quem monta é generate_characters.py).
Todos inventados, com fisionomias do Levante e do Mediterrâneo no século I. Medidas em metros, cores em hexadecimal."""

PRETO, CAST, GRIS, BRANCO = '#17110d', '#2b1a10', '#6e665c', '#d8d2c6'
LEV, NAF, MED = {'caucasian': 0.72, 'african': 0.28}, {'caucasian': 0.35, 'african': 0.65}, {'caucasian': 1.0}

# tunica: até onde desce (fração da perna: 0 quadril, 1 chão) · manga: 0 ombro, 1 cotovelo, 2 pulso
PESSOAS = {
    'jovem': dict(altura=0.955, pele='#b88460', corpo=dict(idade=0.0, musculo=0.55, peso=0.42, raca=LEV), cabelo=CAST, volume=0.017, tunica=0.52, manga=0.72, manto='ombro', alforje=True),
    'homem_a': dict(altura=0.965, pele='#a8744e', idade=0.35, corpo=dict(idade=0.25, musculo=0.6, peso=0.48, raca=LEV, rosto={'nose/nose-hump-incr': 0.5}), cabelo=PRETO, volume=0.016, barba=0.030, tunica=0.55, manga=0.95),
    'homem_b': dict(altura=0.975, pele='#a06c48', idade=0.4, corpo=dict(idade=0.35, musculo=0.5, peso=0.6, raca=LEV), cabelo=PRETO, barba=0.045, tunica=0.93, manga=1.75, manto='ombro', turbante=True),
    'homem_c': dict(altura=0.955, pele='#8a5a3a', idade=0.3, corpo=dict(idade=0.2, musculo=0.68, peso=0.42, raca=NAF), cabelo=PRETO, barba=0.024, tunica=0.50, manga=0.8, turbante=True),
    'homem_d': dict(altura=0.94, pele='#96623f', idade=0.15, corpo=dict(idade=0.05, musculo=0.58, peso=0.45, raca=NAF), cabelo=PRETO, volume=0.012, barba=0.012, tunica=0.90, manga=1.6),
    'anciao': dict(altura=0.93, pele='#b07e5c', idade=0.95, corpo=dict(idade=0.95, musculo=0.4, peso=0.5, raca=LEV, rosto={'nose/nose-hump-incr': 0.7}), cabelo='#8c857a', sobrancelha=GRIS, grisalho=0.9, barba=0.085, barbaCor='#a8a196', careca=True, volume=0.012, tunica=0.94, manga=1.8, manto='ombro'),
    'mulher_a': dict(mulher=True, altura=0.985, pele='#ba8863', corpo=dict(idade=0.0, musculo=0.45, peso=0.42, raca=LEV), cabelo=CAST, volume=0.012, tunica=0.95, manga=1.7, veu=True),
    'mulher_b': dict(mulher=True, altura=1.0, pele='#9c6846', idade=0.25, corpo=dict(idade=0.2, musculo=0.5, peso=0.58, raca=NAF), cabelo=PRETO, volume=0.012, tunica=0.93, manga=1.35, veu=True, manto='ombro'),
    'mulher_c': dict(mulher=True, altura=0.955, pele='#ad7a57', idade=0.85, corpo=dict(idade=0.85, musculo=0.4, peso=0.6, raca=LEV), cabelo='#7a7268', sobrancelha=GRIS, grisalho=0.7, volume=0.012, tunica=0.95, manga=1.8, veu=True),
    'soldado': dict(altura=0.98, pele='#c09070', idade=0.2, corpo=dict(idade=0.15, musculo=0.75, peso=0.45, raca=MED), cabelo=CAST, volume=0.006, tunica=0.50, manga=0.6, armadura=True),
}
