package app.thehenrystory;

import android.content.res.AssetManager;
import android.util.Base64;
import android.util.Log;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.BindException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Lets phones and tablets on the same home network be controllers. It serves the playing game's own controller page
 * over plain http (a page from an https site may not talk to a device on the network) and keeps a WebSocket open to
 * each phone. Only addresses on a home network are answered, and a phone gets in with the four digits on the screen or
 * the secret it was given the last time. Nothing here reaches out to anyone.
 */
final class PhoneServer {
    interface Listener {
        void open(int phone);

        void heard(int phone, String text);

        void gone(int phone);
    }

    /** The game on screen: its folder ("" or "sprout-swap/") and what lets a phone in. */
    private static final class Room {
        final String dir;
        final String code;
        final String secret;

        Room(String dir, String code, String secret) {
            this.dir = dir;
            this.code = code;
            this.secret = secret;
        }
    }

    private static final class Phone {
        final Socket socket;
        final OutputStream out;

        Phone(Socket socket) throws IOException {
            this.socket = socket;
            this.out = socket.getOutputStream();
        }

        synchronized void write(int opcode, byte[] body) throws IOException {
            ByteArrayOutputStream frame = new ByteArrayOutputStream(body.length + 10);
            frame.write(0x80 | opcode);
            if (body.length < 126) {
                frame.write(body.length);
            } else if (body.length < 65536) {
                frame.write(126);
                frame.write(body.length >> 8);
                frame.write(body.length);
            } else {
                frame.write(127);
                for (int shift = 56; shift >= 0; shift -= 8) frame.write((int) ((long) body.length >> shift));
            }
            frame.write(body);
            out.write(frame.toByteArray());
            out.flush();
        }

        void close() {
            try {
                socket.close();
            } catch (IOException ignored) {
                // Already closed.
            }
        }
    }

    private static final String TAG = "Phones";
    private static final int FIRST_PORT = 8787;
    private static final int PORTS = 8;
    private static final int MOST_CONNECTIONS = 24;
    private static final int MOST_PHONES = 12;
    private static final int LONGEST_MESSAGE = 512;
    /** The pages ping every couple of seconds, so a phone this quiet is asleep or gone. */
    private static final int QUIET_MS = 7000;
    /** A wrong code waits this long, one at a time, so nobody can run through all of them. */
    private static final int WRONG_MS = 1500;

    private final AssetManager assets;
    private final Listener listener;
    private final Map<Integer, Phone> phones = new ConcurrentHashMap<>();
    private final java.util.Set<Socket> sockets = Collections.newSetFromMap(new ConcurrentHashMap<>());
    private final AtomicInteger count = new AtomicInteger();
    private final Object wrong = new Object();
    private volatile Room room;
    private volatile ServerSocket server;
    private ExecutorService sender;

    PhoneServer(AssetManager assets, Listener listener) {
        this.assets = assets;
        this.listener = listener;
    }

    /** A game is on and wants phones. dir starts and ends with a slash, as in a page's address. */
    synchronized void host(String dir, String code, String secret) {
        if (!dir.matches("/([a-z0-9-]+/)?") || !code.matches("\\d{4}") || secret.length() < 20) return;
        room = new Room(dir.substring(1), code, secret);
        start();
    }

    /** Back on screen with a game that had phones. */
    synchronized void start() {
        if (server != null || room == null) return;
        sender = Executors.newSingleThreadExecutor();
        for (int port = FIRST_PORT; port < FIRST_PORT + PORTS; port++) {
            try {
                ServerSocket mine = new ServerSocket(port);
                server = mine;
                new Thread(() -> accept(mine), "phones").start();
                return;
            } catch (BindException busy) {
                Log.w(TAG, "Port " + port + " is busy");
            } catch (IOException e) {
                Log.w(TAG, "No phone controllers", e);
                return;
            }
        }
    }

    /** Off screen: nothing listens. The game keeps its room for when it is back. */
    synchronized void stop() {
        if (server == null) return;
        try {
            server.close();
        } catch (IOException ignored) {
            // Nothing left to close.
        }
        server = null;
        for (Socket s : sockets) {
            try {
                s.close();
            } catch (IOException ignored) {
                // Already closed.
            }
        }
        sender.shutdownNow();
    }

    /** The game was left. */
    synchronized void end() {
        room = null;
        stop();
    }

    void send(int n, String text) {
        Phone phone = phones.get(n);
        ExecutorService to = sender;
        if (phone == null || to == null) return;
        try {
            to.execute(() -> {
                try {
                    phone.write(1, text.getBytes(StandardCharsets.UTF_8));
                } catch (IOException e) {
                    phone.close();
                }
            });
        } catch (RejectedExecutionException ignored) {
            // The app is closing.
        }
    }

    void drop(int n) {
        Phone phone = phones.get(n);
        if (phone != null) phone.close();
    }

    /** What to scan or type, such as http://10.0.0.5:8787, or "" when this device is off the network. */
    String base() {
        ServerSocket mine = server;
        String at = mine == null ? "" : address();
        return at.isEmpty() ? "" : "http://" + at + ":" + mine.getLocalPort();
    }

    private static String address() {
        try {
            for (NetworkInterface net : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!net.isUp() || net.isLoopback() || !net.getName().matches("(wlan|eth)\\d+")) continue;
                for (InetAddress a : Collections.list(net.getInetAddresses())) {
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) return a.getHostAddress();
                }
            }
        } catch (IOException | RuntimeException e) {
            Log.w(TAG, "No address", e);
        }
        return "";
    }

    private void accept(ServerSocket from) {
        while (!from.isClosed()) {
            try {
                Socket s = from.accept();
                InetAddress a = s.getInetAddress();
                if (sockets.size() >= MOST_CONNECTIONS || !(a.isSiteLocalAddress() || a.isLoopbackAddress())) {
                    s.close();
                    continue;
                }
                sockets.add(s);
                new Thread(() -> serve(s), "phone").start();
            } catch (IOException e) {
                if (!from.isClosed()) Log.w(TAG, "accept", e);
            }
        }
    }

    private void serve(Socket s) {
        try (Socket socket = s) {
            socket.setTcpNoDelay(true);
            socket.setSoTimeout(QUIET_MS);
            DataInputStream in = new DataInputStream(new BufferedInputStream(socket.getInputStream()));
            String[] request = line(in).split(" ");
            Map<String, String> headers = new HashMap<>();
            for (String h = line(in); !h.isEmpty(); h = line(in)) {
                if (headers.size() > 60) return;
                int colon = h.indexOf(':');
                if (colon > 0) headers.put(h.substring(0, colon).trim().toLowerCase(Locale.ROOT), h.substring(colon + 1).trim());
            }
            String host = headers.get("host");
            Room r = room;
            // Only by address: a website elsewhere can point its own name here, but can't use ours.
            if (r == null || request.length < 2 || !request[0].equals("GET") || host == null || !host.matches("[0-9.]+:\\d+")) {
                reply(socket, "400 Bad Request", "text/plain", new byte[0], "");
                return;
            }
            String[] target = request[1].split("\\?", 2);
            if (target[0].equals("/ws")) {
                String key = headers.get("sec-websocket-key");
                String words = target.length > 1 && target[1].startsWith("k=") ? target[1].substring(2) : "";
                if (key == null || !("http://" + host).equals(headers.get("origin"))) {
                    reply(socket, "403 Forbidden", "text/plain", new byte[0], "");
                } else if (!same(words, r.code) && !same(words, r.secret)) {
                    synchronized (wrong) {
                        Thread.sleep(WRONG_MS);
                    }
                    reply(socket, "403 Forbidden", "text/plain", new byte[0], "");
                } else {
                    talk(socket, in, key);
                }
                return;
            }
            String page = r.dir + "controller.html", name = target[0].substring(1);
            if (name.isEmpty() || name.equals(r.dir)) {
                if (!name.equals(r.dir) || r.dir.isEmpty() && target[0].equals("/")) {
                    reply(socket, "302 Found", "text/plain", new byte[0], "Location: /" + page + "\r\n");
                    return;
                }
                name = page;
            }
            // The controller page and its own files. The rest of the app is not handed out.
            boolean mine = name.startsWith(r.dir) && name.substring(r.dir.length()).matches("(fonts/|icons/|art/)?[A-Za-z0-9_-]+\\.(html|js|css|woff2|ttf|png|webp|jpg)");
            byte[] body = mine && !name.endsWith("index.html") ? read(name) : null;
            if (body == null) reply(socket, "404 Not Found", "text/plain", new byte[0], "");
            else reply(socket, "200 OK", Files.type(name), body, "");
        } catch (IOException | RuntimeException e) {
            Log.d(TAG, "closed: " + e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            sockets.remove(s);
        }
    }

    private static boolean same(String a, String b) {
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }

    private byte[] read(String name) {
        try (InputStream in = assets.open(name)) {
            return Files.all(in);
        } catch (IOException e) {
            return null;
        }
    }

    private void talk(Socket socket, DataInputStream in, String key) throws IOException {
        String accept;
        try {
            accept = Base64.encodeToString(MessageDigest.getInstance("SHA-1").digest(
                    (key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII)), Base64.NO_WRAP);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
        if (phones.size() >= MOST_PHONES) return;
        Phone phone = new Phone(socket);
        phone.out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                + "Sec-WebSocket-Accept: " + accept + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        phone.out.flush();
        int n = count.incrementAndGet();
        phones.put(n, phone);
        listener.open(n);
        try {
            while (true) {
                int head = in.readUnsignedByte();
                int size = in.readUnsignedByte();
                boolean masked = (size & 0x80) != 0;
                size &= 0x7f;
                if (size == 126) size = in.readUnsignedShort();
                // Our page only sends short, whole, masked messages.
                if (!masked || size > LONGEST_MESSAGE || (head & 0x80) == 0) return;
                byte[] mask = new byte[4];
                in.readFully(mask);
                byte[] body = new byte[size];
                in.readFully(body);
                for (int i = 0; i < size; i++) body[i] ^= mask[i & 3];
                int opcode = head & 0xf;
                if (opcode == 8) return;
                if (opcode == 9) phone.write(10, body);
                if (opcode != 1) continue;
                String text = new String(body, StandardCharsets.UTF_8);
                if (text.startsWith("P ")) phone.write(1, body); // how long a message takes, answered right here
                else listener.heard(n, text);
            }
        } finally {
            phones.remove(n);
            listener.gone(n);
        }
    }

    private static void reply(Socket s, String status, String type, byte[] body, String more) throws IOException {
        OutputStream out = s.getOutputStream();
        out.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\n" + more
                + "Cache-Control: no-store\r\nX-Frame-Options: DENY\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = in.read()) != '\n'; ) {
            if (c < 0 || b.length() > 4000) throw new IOException("bad request");
            if (c != '\r') b.append((char) c);
        }
        return b.toString();
    }
}
