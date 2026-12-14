package local.elsistema.app;

import android.content.res.AssetManager;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Servidor HTTP mínimo en 127.0.0.1 para servir los assets embebidos.
 * El puerto es fijo a propósito: el origen (host:puerto) determina el
 * almacenamiento IndexedDB de la WebView y debe sobrevivir a los reinicios.
 */
final class AssetServer {

    static final String HOST = "127.0.0.1";
    static final int PORT = 47831;

    private static final Map<String, String> MIME = new HashMap<>();

    static {
        MIME.put("html", "text/html; charset=utf-8");
        MIME.put("js", "text/javascript; charset=utf-8");
        MIME.put("mjs", "text/javascript; charset=utf-8");
        MIME.put("css", "text/css; charset=utf-8");
        MIME.put("json", "application/json; charset=utf-8");
        MIME.put("webmanifest", "application/manifest+json; charset=utf-8");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("ico", "image/x-icon");
        MIME.put("woff2", "font/woff2");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("wav", "audio/wav");
        MIME.put("ogg", "audio/ogg");
        MIME.put("txt", "text/plain; charset=utf-8");
    }

    private final AssetManager assets;
    private ServerSocket socket;
    private ExecutorService workers;
    private volatile boolean running;

    AssetServer(AssetManager assets) {
        this.assets = assets;
    }

    int start() throws IOException {
        InetAddress loopback = InetAddress.getByAddress(new byte[] {127, 0, 0, 1});
        socket = new ServerSocket();
        socket.setReuseAddress(true);
        socket.bind(new InetSocketAddress(loopback, PORT));

        running = true;
        workers = Executors.newFixedThreadPool(4);

        Thread acceptor = new Thread(new Runnable() {
            @Override
            public void run() {
                while (running) {
                    try {
                        final Socket client = socket.accept();
                        workers.execute(new Runnable() {
                            @Override
                            public void run() {
                                handle(client);
                            }
                        });
                    } catch (IOException error) {
                        if (running) {
                            error.printStackTrace();
                        }
                    }
                }
            }
        }, "asset-acceptor");
        acceptor.setDaemon(true);
        acceptor.start();
        return socket.getLocalPort();
    }

    void stop() {
        running = false;
        if (socket != null) {
            try {
                socket.close();
            } catch (IOException ignored) {
                // nada que hacer al cerrar
            }
        }
        if (workers != null) {
            workers.shutdownNow();
        }
    }

    private void handle(Socket client) {
        try (Socket open = client) {
            open.setSoTimeout(5000);

            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(open.getInputStream(), StandardCharsets.ISO_8859_1));
            String requestLine = reader.readLine();
            if (requestLine == null || requestLine.isEmpty()) {
                return;
            }

            String header;
            while ((header = reader.readLine()) != null && !header.isEmpty()) {
                // Se descartan las cabeceras: la app solo hace peticiones simples.
            }

            String[] parts = requestLine.split(" ");
            if (parts.length < 2) {
                respond(open, 400, "text/plain; charset=utf-8", "Petición inválida");
                return;
            }

            String method = parts[0];
            String target = parts[1];
            String path = decodePath(target);
            if (path == null) {
                respond(open, 400, "text/plain; charset=utf-8", "Ruta inválida");
                return;
            }
            if ("/".equals(path) || path.isEmpty()) {
                path = "/index.html";
            }
            if (!path.startsWith("/") || path.contains("..") || path.indexOf('\0') >= 0) {
                respond(open, 404, "text/plain; charset=utf-8", "No encontrado");
                return;
            }

            byte[] body;
            try {
                body = readAsset("www" + path);
            } catch (IOException missing) {
                respond(open, 404, "text/plain; charset=utf-8", "No encontrado");
                return;
            }

            if ("HEAD".equals(method)) {
                writeHeaders(open, 200, mimeFor(path), body.length);
            } else if ("GET".equals(method)) {
                writeHeaders(open, 200, mimeFor(path), body.length);
                open.getOutputStream().write(body);
            } else {
                respond(open, 405, "text/plain; charset=utf-8", "Método no permitido");
            }
        } catch (IOException ignored) {
            // Cliente desconectado o petición cortada.
        }
    }

    private String decodePath(String target) {
        String raw = target;
        int query = raw.indexOf('?');
        if (query >= 0) {
            raw = raw.substring(0, query);
        }
        try {
            return URLDecoder.decode(raw, "UTF-8");
        } catch (Exception error) {
            return null;
        }
    }

    private byte[] readAsset(String path) throws IOException {
        try (InputStream input = assets.open(path)) {
            ByteArrayOutputStream output = new ByteArrayOutputStream(4096);
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) > 0) {
                output.write(buffer, 0, read);
            }
            return output.toByteArray();
        }
    }

    private String mimeFor(String path) {
        int dot = path.lastIndexOf('.');
        if (dot < 0 || dot == path.length() - 1) {
            return "application/octet-stream";
        }
        String extension = path.substring(dot + 1).toLowerCase(Locale.US);
        String mime = MIME.get(extension);
        return mime != null ? mime : "application/octet-stream";
    }

    private void respond(Socket socket, int status, String contentType, String message) throws IOException {
        byte[] body = message.getBytes(StandardCharsets.UTF_8);
        writeHeaders(socket, status, contentType, body.length);
        socket.getOutputStream().write(body);
    }

    private void writeHeaders(Socket socket, int status, String contentType, int length) throws IOException {
        String reason = status == 200 ? "OK" : status == 404 ? "Not Found" : status == 405 ? "Method Not Allowed" : "Bad Request";
        OutputStream output = socket.getOutputStream();
        String headers = "HTTP/1.1 " + status + " " + reason + "\r\n"
                + "Content-Type: " + contentType + "\r\n"
                + "Content-Length: " + length + "\r\n"
                + "Cache-Control: no-store\r\n"
                + "Connection: close\r\n"
                + "\r\n";
        output.write(headers.getBytes(StandardCharsets.ISO_8859_1));
        output.flush();
    }
}
