package com.sipandfind.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

@CapacitorPlugin(name = "MobileBridge")
public class MobileBridgePlugin extends Plugin {
    @PluginMethod
    public void saveFile(PluginCall call) {
        String filename = call.getString("filename", "微醺手册备份.json");
        String content = call.getString("content");
        if (content == null || content.length() > 10 * 1024 * 1024) { call.reject("文件内容无效或超过10 MB"); return; }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("mime", "application/json").split(";")[0]);
        intent.putExtra(Intent.EXTRA_TITLE, filename.replaceAll("[/\\\\]", "_").substring(0, Math.min(filename.length(), 140)));
        getActivity().runOnUiThread(() -> {
            try { startActivityForResult(call, intent, "documentCreated"); }
            catch (Exception error) { call.reject("未能打开系统文件保存窗口", error); }
        });
    }

    @ActivityCallback
    private void documentCreated(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject response = new JSObject(); response.put("cancelled", true); call.resolve(response); return;
        }
        Uri uri = result.getData().getData();
        try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (stream == null) throw new IllegalStateException("无法打开所选文件");
            stream.write(call.getString("content", "").getBytes(StandardCharsets.UTF_8));
            JSObject response = new JSObject(); response.put("cancelled", false); call.resolve(response);
        } catch (Exception error) { call.reject("文件保存失败", error); }
    }

    @PluginMethod
    public void copyText(PluginCall call) {
        String value = call.getString("value", "");
        getActivity().runOnUiThread(() -> {
            ClipboardManager manager = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            manager.setPrimaryClip(ClipData.newPlainText("酒名", value)); call.resolve();
        });
    }

    @PluginMethod
    public void loadPersonalData(PluginCall call) {
        String value = getContext().getSharedPreferences("personal-data", Context.MODE_PRIVATE).getString("snapshot", "");
        JSObject response = new JSObject(); response.put("value", value); call.resolve(response);
    }

    @PluginMethod
    public void storePersonalData(PluginCall call) {
        String value = call.getString("value");
        if (value == null || value.length() > 10 * 1024 * 1024) { call.reject("个人资料大小无效"); return; }
        boolean saved = getContext().getSharedPreferences("personal-data", Context.MODE_PRIVATE).edit().putString("snapshot", value).commit();
        if (saved) call.resolve(); else call.reject("个人资料保存失败");
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        try {
            Uri uri = Uri.parse(call.getString("url", ""));
            if (!"https".equals(uri.getScheme()) || !Arrays.asList("iba-world.com", "www.thecocktaildb.com", "github.com",
                    "www.liquor.com", "www.campari.com", "www.diffordsguide.com", "www.arnaudsrestaurant.com",
                    "www.stgermainliqueur.com", "www.baileys.com").contains(uri.getHost())) {
                call.reject("不支持的外部地址"); return;
            }
            getActivity().runOnUiThread(() -> {
                try { getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri)); call.resolve(); }
                catch (Exception error) { call.reject("未能打开外部浏览器", error); }
            });
        } catch (Exception error) { call.reject("未能打开外部浏览器", error); }
    }

    @PluginMethod
    public void exit(PluginCall call) { call.resolve(); getActivity().runOnUiThread(() -> getActivity().finish()); }
}
