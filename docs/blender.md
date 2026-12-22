# Blender

Os modelos do jogo são gerados por scripts Python (`blender/scripts/`) e podem ser editados à mão nos `.blend`.

## Refazer tudo

```bash
npm install -g gltfpack                 # compactação (MIT)
git clone --depth 1 https://github.com/makehumancommunity/mpfb2 ~/mpfb2      # corpo humano base (dados CC0)
blender --background --python blender/scripts/build_assets.py
```

Sem o Blender instalado, o mesmo funciona com `pip install bpy` (Python 3.13 para o bpy 5.2) e `python blender/scripts/build_assets.py`.
Só algumas etapas: `... build_assets.py -- veiculos cenario`. Com `--blend`, grava também os arquivos editáveis.

**Debian 11 (GLIBC 2.31):** os pacotes oficiais do Blender para Linux pedem GLIBC 2.28 ou mais nova, então rodam sem mexer no
sistema: baixe o `.tar.xz` em blender.org, extraia numa pasta sua e chame `./blender`. Nunca troque a GLIBC do sistema.
O módulo `bpy` do pip pode pedir uma GLIBC mais nova; nesse caso use o Blender extraído.

Testado aqui com o módulo `bpy` 5.2 em Linux x86_64. O modo `blender --background` usa os mesmos scripts, mas não foi testado com o programa instalado.

## Scripts

| Script | Faz |
|---|---|
| `build_assets.py` | tudo em ordem; para e avisa se algo falha, sem tocar em `assets/` |
| `generate_characters.py` | 10 pessoas com roupas do século I, dois LODs, esqueleto com nomes do Mixamo |
| `generate_animations.py` | 43 clipes próprios |
| `generate_vehicles.py` | biga, carroça, carro de bois e raeda, com peças separadas |
| `generate_buildings.py` | seis casas; o material da parede muda por vila |
| `generate_urban_props.py` | 24 objetos: barraca, poço, forno, tear, moinho, bancos, tochas, ânforas… |
| `generate_textures.py` | dez conjuntos PBR (cor, normal, oclusão/aspereza/metal) |
| `import_mixamo.py`, `retarget_animations.py` | veja `mixamo.md` |
| `generate_lods.py`, `generate_colliders.py` | para um GLB qualquer |
| `export_glb.py` | um `.blend` editado à mão vira GLB do jogo |
| `optimize_models.py` | gltfpack: de `blender/_bruto/` para `assets/` |
| `validate_assets.py` | confere formato, nós, LODs, ossos, clipes, texturas e triângulos; sai com 1 se achar erro |

## Editar à mão

1. Abra, por exemplo, `blender/vehicles/raeda.blend`.
2. Mantenha os nomes dos objetos e materiais: o jogo procura `Wheel_FL`, `Body`, `DriverSeat`… e troca `Madeira`, `Ferro`… pelos materiais dele.
3. `blender --background --python blender/scripts/export_glb.py -- blender/vehicles/raeda.blend assets/vehicles/raeda.glb`
4. `python blender/scripts/validate_assets.py`

Rodar o gerador de novo apaga a edição manual. Padrão: metros, Y para cima no GLB, frente em +Z, origem no chão.

## Hierarquia dos veículos

```
VehicleRoot
├── Body, Part_1…n          peças que se soltam com o dano
├── Door_L, Door_R          só na raeda
├── Axle_Front → Wheel_FL, Wheel_FR, Drawbar      a dianteira gira para virar
├── Wheel_RL, Wheel_RR      (nos de duas rodas: Wheel_L, Wheel_R)
├── DriverSeat, PassengerSeat_n, Hitch_n, Reins_n, Lantern_n
└── COL_<nome>
```
