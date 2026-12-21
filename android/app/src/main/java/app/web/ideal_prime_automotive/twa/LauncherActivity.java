package app.web.ideal_prime_automotive.twa;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Collections;
import org.json.JSONException;
import org.json.JSONObject;

/** Shows the website in a window that Android keeps out of screenshots and screen recordings. */
public class LauncherActivity extends ComponentActivity {
    private static final String HOST = "ideal-prime-automotive.web.app", HOME = "https://" + HOST + "/";
    private WebView web;
    private FrameLayout root;
    private View fullScreen;
    private WebChromeClient.CustomViewCallback fullScreenDone;
    private ValueCallback<Uri[]> picking;
    private String wanted = HOME;
    private final ActivityResultLauncher<Intent> picker = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> {
        if (picking == null) return;
        Intent d = r.getData();
        Uri[] out = null;
        if (r.getResultCode() == RESULT_OK && d != null) {
            ClipData c = d.getClipData();
            if (c != null) { out = new Uri[c.getItemCount()]; for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri(); }
            else if (d.getData() != null) out = new Uri[] { d.getData() };
        }
        picking.onReceiveValue(out);
        picking = null;
    });

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE); // no screenshots, recordings or preview in recent apps
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(false);
        bars.setAppearanceLightNavigationBars(false);

        root = new FrameLayout(this);
        root.setBackgroundColor(ContextCompat.getColor(this, R.color.ink));
        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        // Keeps the page clear of the status bar, the navigation bar and the keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, all) -> {
            Insets i = all.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chrome());
        // Only our own site can talk to the app, never a page it links to.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
            WebViewCompat.addWebMessageListener(web, "IdealApp", Collections.singleton("https://" + HOST), (v, msg, origin, mainFrame, reply) -> { if (mainFrame) onMessage(msg.getData(), reply); });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (fullScreen != null) fullScreenDone.onCustomViewHidden();
                else if (web.canGoBack()) web.goBack();
                else finish();
            }
        });
        if (saved == null || web.restoreState(saved) == null) open(getIntent());
    }
    @Override protected void onNewIntent(@NonNull Intent i) { super.onNewIntent(i); setIntent(i); if (i.getData() != null) open(i); }
    @Override protected void onSaveInstanceState(@NonNull Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { root.removeView(web); web.destroy(); super.onDestroy(); }

    private void open(Intent i) {
        Uri u = i.getData();
        wanted = u != null && ours(u) ? u.toString() : HOME;
        web.loadUrl(wanted);
    }
    private static boolean ours(Uri u) { return "https".equals(u.getScheme()) && HOST.equals(u.getHost()); }
    private void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    private class Pages extends WebViewClient {
        /** WhatsApp, calls, email and other sites open in their own apps. */
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!r.isForMainFrame() || ours(u)) return false;
            String s = u.getScheme();
            if ("https".equals(s) || "http".equals(s) || "tel".equals(s) || "mailto".equals(s)) {
                try { startActivity(new Intent("tel".equals(s) ? Intent.ACTION_DIAL : "mailto".equals(s) ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW, u)); }
                catch (ActivityNotFoundException e) { toast("No app on this phone can open that."); }
            }
            return true;
        }
        @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (!r.isForMainFrame()) return;
            wanted = ours(r.getUrl()) ? r.getUrl().toString() : HOME;
            String page = "<meta name=viewport content='width=device-width'><body style='font:18px sans-serif;text-align:center;padding:30vh 24px 0'><h2>You are offline</h2><p>Check your internet connection.</p>"
                + "<a href='" + wanted.replace("'", "%27").replace("<", "%3C") + "' style='display:inline-block;background:#b80a06;color:#fff;padding:14px 24px;border-radius:8px;text-decoration:none;font-weight:bold'>Try again</a>";
            v.loadDataWithBaseURL(null, page, "text/html", "utf-8", wanted);
        }
        @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { recreate(); return true; }
    }

    private class Chrome extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = cb;
            String[] types = p.getAcceptTypes();
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(types.length == 1 && !types[0].isEmpty() ? types[0] : "*/*");
            if (types.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types);
            i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try { picker.launch(i); } catch (ActivityNotFoundException e) { picking = null; toast("No app on this phone can choose photos."); return false; }
            return true;
        }
        @Override public void onShowCustomView(View v, CustomViewCallback cb) {
            if (fullScreen != null) { cb.onCustomViewHidden(); return; }
            fullScreen = v; fullScreenDone = cb;
            v.setBackgroundColor(Color.BLACK);
            root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        }
        @Override public void onHideCustomView() { if (fullScreen != null) root.removeView(fullScreen); fullScreen = null; fullScreenDone = null; }
    }

    /* ---------- what the site can ask the app to do ---------- */
    private void onMessage(String text, JavaScriptReplyProxy reply) {
        String id = "";
        try {
            JSONObject m = new JSONObject(text);
            id = m.getString("id");
            switch (m.getString("do")) {
                case "google": google(id, reply); break;
                case "share": send(m, Intent.ACTION_SEND); answer(reply, id, "ok", ""); break;
                case "open": send(m, Intent.ACTION_VIEW); answer(reply, id, "ok", ""); break;
                case "save": save(m); answer(reply, id, "ok", ""); break;
                default: answer(reply, id, "error", "Please update the app.");
            }
        } catch (JSONException | IOException | ActivityNotFoundException | IllegalArgumentException e) { answer(reply, id, "error", "Your phone could not do that."); }
    }
    private static void answer(JavaScriptReplyProxy to, String id, String key, String value) {
        try { to.postMessage(new JSONObject().put("id", id).put(key, value).toString()); } catch (JSONException e) { throw new IllegalStateException(e); }
    }
    /** Google does not allow its login page inside apps, so the phone's own account picker is used. */
    private void google(String id, JavaScriptReplyProxy reply) {
        GetCredentialRequest q = new GetCredentialRequest.Builder().addCredentialOption(new GetSignInWithGoogleOption.Builder(getString(R.string.google_client_id)).build()).build();
        CredentialManager.create(this).getCredentialAsync(this, q, new CancellationSignal(), ContextCompat.getMainExecutor(this), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
            @Override public void onResult(GetCredentialResponse r) {
                Credential c = r.getCredential();
                if (GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) answer(reply, id, "ok", GoogleIdTokenCredential.createFrom(c.getData()).getIdToken());
                else answer(reply, id, "error", "Google login did not work. Please try again.");
            }
            @Override public void onError(@NonNull GetCredentialException e) {
                answer(reply, id, "error", e instanceof GetCredentialCancellationException ? "Google login was closed before it finished." : "Google login did not work on this phone. Add a Google account to the phone, or use your email and password.");
            }
        });
    }
    private static String name(JSONObject m) throws JSONException { return m.getString("name").replaceAll("[^A-Za-z0-9._-]", "-"); }
    private void send(JSONObject m, String action) throws JSONException, IOException {
        File dir = new File(getCacheDir(), "shared"), f = new File(dir, name(m));
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("no folder");
        try (OutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(m.getString("data"), Base64.DEFAULT)); }
        Uri u = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
        String type = m.getString("type");
        Intent i = new Intent(action).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (Intent.ACTION_VIEW.equals(action)) { startActivity(i.setDataAndType(u, type)); return; }
        i.setType(type).putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_TEXT, m.optString("text"));
        i.setClipData(ClipData.newRawUri(null, u));
        startActivity(Intent.createChooser(i, null));
    }
    private void save(JSONObject m) throws JSONException, IOException {
        if (Build.VERSION.SDK_INT < 29) { send(m, Intent.ACTION_SEND); return; } // older phones: choose where to keep it
        ContentValues v = new ContentValues();
        v.put(MediaStore.Downloads.DISPLAY_NAME, name(m));
        v.put(MediaStore.Downloads.MIME_TYPE, m.getString("type"));
        Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (u == null) throw new IOException("not saved");
        try (OutputStream o = getContentResolver().openOutputStream(u)) { if (o == null) throw new IOException("not saved"); o.write(Base64.decode(m.getString("data"), Base64.DEFAULT)); }
        toast("Saved in Downloads.");
    }
}
