package app.kairos.viajante;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

/** Mostra o jogo que está dentro do APK (assets/www). Nada é buscado na internet. */
public class MainActivity extends Activity {
  // Endereço reservado pelo Android para conteúdo do próprio app; não mudar: o progresso salvo fica preso a ele.
  private static final String HOST = "appassets.androidplatform.net";
  private static final String INICIO = "https://" + HOST + "/index.html";
  // Voltar funciona como Esc: fecha o painel aberto ou abre a pausa. Na tela título, avisa que pode sair.
  private static final String VOLTAR =
      "(function(){var t=document.getElementById('title-screen');"
      + "if(!t||!t.classList.contains('hidden'))return 'titulo';"
      + "document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}));"
      + "document.body.dispatchEvent(new KeyboardEvent('keyup',{key:'Escape',code:'Escape',bubbles:true}));return 'jogo';})()";

  private WebView web;
  private long ultimoVoltar;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    abrir();
  }

  private void abrir() {
    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.setWebViewClient(new Cliente());
    setContentView(web);
    telaCheia();
    web.loadUrl(INICIO);
  }

  private void telaCheia() {
    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override public void onWindowFocusChanged(boolean foco) {
    super.onWindowFocusChanged(foco);
    if (foco) telaCheia();
  }

  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

  @Override public void onBackPressed() {
    final long agora = SystemClock.elapsedRealtime();
    web.evaluateJavascript(VOLTAR, new android.webkit.ValueCallback<String>() {
      @Override public void onReceiveValue(String r) {
        if (!"\"titulo\"".equals(r)) return;
        if (agora - ultimoVoltar < 2500) { finish(); return; }
        ultimoVoltar = agora;
        Toast.makeText(MainActivity.this, "Toque em voltar de novo para sair", Toast.LENGTH_SHORT).show();
      }
    });
  }

  private final class Cliente extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
      Uri u = req.getUrl();
      String p = u.getPath();
      if (!HOST.equals(u.getHost()) || p == null || p.contains("..")) return vazio();
      if (p.equals("/")) p = "/index.html";
      try {
        InputStream in = getAssets().open("www" + p);
        String tipo = tipo(p);
        boolean texto = tipo.startsWith("text/") || tipo.equals("application/json");
        return new WebResourceResponse(tipo, texto ? "utf-8" : null, in);
      } catch (IOException e) {
        return vazio();
      }
    }

    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
      return !HOST.equals(req.getUrl().getHost());
    }

    // O sistema pode encerrar o desenho por falta de memória: reabre o jogo em vez de fechar o app.
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      v.destroy();
      abrir();
      return true;
    }
  }

  private static WebResourceResponse vazio() {
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
        Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
  }

  private static String tipo(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".js")) return "text/javascript";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".json")) return "application/json";
    if (p.endsWith(".glb")) return "model/gltf-binary";
    if (p.endsWith(".webp")) return "image/webp";
    if (p.endsWith(".png")) return "image/png";
    return "application/octet-stream";
  }
}
