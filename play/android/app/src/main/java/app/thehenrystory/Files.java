package app.thehenrystory;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/** The app's own web files: what kind each is, and reading one whole. */
final class Files {
    private Files() {}

    static String type(String name) {
        switch (name.substring(name.lastIndexOf('.') + 1)) {
            case "html": return "text/html; charset=utf-8";
            case "js": return "text/javascript; charset=utf-8";
            case "css": return "text/css; charset=utf-8";
            case "txt": return "text/plain; charset=utf-8";
            case "woff2": return "font/woff2";
            case "ttf": return "font/ttf";
            case "png": return "image/png";
            case "jpg": return "image/jpeg";
            case "webp": return "image/webp";
            case "mp3": return "audio/mpeg";
            case "wav": return "audio/wav";
            case "glb": return "model/gltf-binary";
            default: return "application/octet-stream";
        }
    }

    static byte[] all(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16384];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        return out.toByteArray();
    }
}
