import groovy.json.JsonSlurper

plugins { id("com.android.application") }

// Every store app is one entry in play/apps.json: a permanent ID, a name and the games inside. This makes a build
// flavor of each, playing the files that play/sync.mjs gathered in play/build/<app>/.
val play = rootDir.parentFile
@Suppress("UNCHECKED_CAST")
val conf = JsonSlurper().parse(play.resolve("apps.json")) as Map<String, Map<String, Map<String, Any>>>
val origin = (conf as Map<String, Any>)["origin"] as String

android {
    namespace = "app.thehenrystory"
    compileSdk = 36
    defaultConfig {
        minSdk = 26
        targetSdk = 36
        // The store refuses a number it has seen before: raise it with every upload.
        versionCode = (System.getenv("THS_VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("THS_VERSION_NAME") ?: "1.0.0"
        buildConfigField("String", "ORIGIN", "\"$origin\"")
    }
    buildFeatures { buildConfig = true; resValues = true }
    flavorDimensions += "app"
    productFlavors {
        for ((key, app) in conf["apps"]!!) create(key) {
            dimension = "app"
            applicationId = app["id"] as String
            val games = app["games"] as List<*>
            val start = app["start"] ?: conf["games"]!![games[0]]!!["start"]
            buildConfigField("String", "START", "\"$start\"")
            // Games that have an app of their own on the TV, as page=package: the picker opens that app when it is there.
            val own = (app["installed"] as Map<*, *>?).orEmpty().map { (g, id) -> "${conf["games"]!![g]!!["start"]}=$id" }
            buildConfigField("String", "INSTALLED", "\"${own.joinToString(" ")}\"")
            resValue("string", "app_name", app["name"] as String)
            resValue("color", "back", app["color"] as String)
        }
    }
    for (key in conf["apps"]!!.keys) sourceSets.getByName(key) {
        assets.directories.add(play.resolve("build/$key").path)
        res.directories.add(rootDir.resolve("art/$key").path)
    }
    signingConfigs {
        // The upload key stays out of the repo: its place and passwords come from the machine that builds.
        System.getenv("THS_KEYSTORE")?.let { file ->
            create("upload") {
                storeFile = file(file)
                storePassword = System.getenv("THS_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("THS_KEY_ALIAS") ?: "upload"
                keyPassword = System.getenv("THS_KEY_PASSWORD") ?: System.getenv("THS_KEYSTORE_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("debug") { applicationIdSuffix = ".test" } // sits beside the store copy, with its own saves
        getByName("release") {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("upload")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}

// The family's own app never goes to a store. Its debug build is the one that is used, so it takes the real ID, and its
// saves can be backed up. Always build it on the same computer: Android updates an app only when the key matches.
androidComponents {
    for ((key, app) in conf["apps"]!!) if (app["family"] == true) {
        onVariants(selector().withBuildType("debug").withFlavor("app" to key)) { it.applicationId.set(app["id"] as String) }
        beforeVariants(selector().withBuildType("release").withFlavor("app" to key)) { it.enable = false }
    }
}

// A build without its web files would make an app that opens on nothing.
tasks.configureEach {
    if (name.startsWith("merge") && name.endsWith("Assets")) doFirst {
        val key = conf["apps"]!!.keys.first { name.lowercase().contains(it) }
        check(play.resolve("build/$key/ths-app.js").exists()) { "Run node play/sync.mjs first" }
    }
}
