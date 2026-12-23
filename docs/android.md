# APK para Android

O app (`app.kairos.viajante`) é uma casca em Java, sem bibliotecas externas: um WebView em tela cheia que abre os
mesmos `index.html`, `css/`, `js/` e `assets/` do site, copiados para dentro do APK. Qualquer outro endereço é recusado.

- Android 7.0 ou mais novo, com o "Android System WebView" (ou Chrome) na versão 89 ou superior.
- Tela deitada. O botão voltar fecha painéis e abre a pausa; na tela título, dois toques saem.
- O progresso fica no aparelho, separado do progresso do site.

## Gerar

No Ubuntu: `apt install apksigner zipalign dalvik-exchange aapt openjdk-21-jdk`. O `android.jar` (API 34) vem do Maven Central na primeira vez.

```bash
KAIROS_CHAVE=/caminho/kairos.p12 KAIROS_SENHA='...' android/gerar_apk.sh KAIROS.apk
```

A chave e a senha **não ficam no repositório**. Para o Android aceitar uma versão nova por cima da antiga, assine com a
mesma chave e aumente `android:versionCode` em `android/AndroidManifest.xml`. Sem a chave, só desinstalando (o progresso se perde).

## O que foi verificado

Assinatura (v2 e v3), alinhamento e manifesto do APK; e o conteúdo extraído dele aberto em Chromium emulando um celular
deitado, com as mesmas regras de carregamento. **Ainda não foi testado num aparelho Android de verdade.**

A Play Store exige outro formato (AAB) e nível de API mais novo; este APK é para instalação direta.
