package app.thehenrystory;
/** Runs the app's real PhoneServer on a computer: tab-separated commands on stdin, events on stdout. See phones.mjs. */
public class Desk {
    static synchronized void say(String s) { System.out.println(s); System.out.flush(); }
    /** A made-up home address, which kit.mjs points back at this computer. Unlike 127.0.0.1, browsers treat it as they would the TV. */
    static String at(PhoneServer s) throws Exception {
        java.lang.reflect.Field f = PhoneServer.class.getDeclaredField("server");
        f.setAccessible(true);
        java.net.ServerSocket on = (java.net.ServerSocket) f.get(s);
        return on == null ? "" : "http://" + "10.9.9.9" + ":" + on.getLocalPort();
    }
    public static void main(String[] a) throws Exception {
        PhoneServer s = new PhoneServer(new android.content.res.AssetManager(a[0]), new PhoneServer.Listener() {
            public void open(int n) { say("open\t" + n); }
            public void heard(int n, String t) { say("heard\t" + n + "\t" + t); }
            public void gone(int n) { say("gone\t" + n); }
        });
        java.io.BufferedReader in = new java.io.BufferedReader(new java.io.InputStreamReader(System.in, "UTF-8"));
        for (String l; (l = in.readLine()) != null; ) {
            String[] w = l.split("\t", 4);
            switch (w[0]) {
                case "host": s.host(w[1], w[2], w[3]); say("base\t" + at(s)); break;
                case "send": s.send(Integer.parseInt(w[1]), w[2]); break;
                case "drop": s.drop(Integer.parseInt(w[1])); break;
                case "stop": s.stop(); break;
                case "start": s.start(); say("base\t" + at(s)); break;
                case "end": s.end(); break;
            }
        }
        System.exit(0);
    }
}
