package android.content.res;
public class AssetManager {
    private final java.io.File root;
    public AssetManager(String root) { this.root = new java.io.File(root); }
    public java.io.InputStream open(String name) throws java.io.IOException { return new java.io.FileInputStream(new java.io.File(root, name)); }
}
