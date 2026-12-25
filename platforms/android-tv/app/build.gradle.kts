plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "top.flexphim.tv"
    compileSdk = 34

    defaultConfig {
        applicationId = "top.flexphim.tv"
        minSdk = 21
        targetSdk = 34
        // CI builds count up so a new beta installs over the previous one.
        val buildNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"

        // Where the app looks for a newer APK (a small latest.json). Empty turns
        // the in-app update check off, e.g. for local builds.
        val updateManifestUrl = System.getenv("TV_UPDATE_MANIFEST_URL")?.trim().orEmpty()
        buildConfigField("String", "UPDATE_MANIFEST_URL", "\"${updateManifestUrl.replace("\"", "")}\"")
    }

    buildFeatures {
        buildConfig = true
    }

    // A fixed release key (from CI secrets) lets each beta install over the
    // last one, keeping the user's login and settings. Without it the build
    // falls back to the runner's throwaway debug key.
    val releaseKeystore = System.getenv("TV_KEYSTORE_PATH")?.let { file(it) }?.takeIf { it.exists() }
    signingConfigs {
        if (releaseKeystore != null) {
            create("release") {
                storeFile = releaseKeystore
                storePassword = System.getenv("TV_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("TV_KEY_ALIAS")
                keyPassword = System.getenv("TV_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (releaseKeystore != null) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }

    kotlinOptions {
        jvmTarget = "1.8"
    }

    sourceSets {
        getByName("main") {
            assets.srcDirs("src/main/assets")
        }
    }
}

// Media3 1.4.x is the last line that builds against compileSdk 34 and runs on
// Android 5.0 (minSdk 21), which this app keeps for older TV boxes.
val media3Version = "1.4.1"

dependencies {
    implementation("androidx.core:core-ktx:1.12.0")
    implementation("androidx.appcompat:appcompat:1.6.1")
    implementation("androidx.leanback:leanback:1.0.0")

    // Native player for m3u8 (HLS) sources: hardware decoding, quick seeking.
    implementation("androidx.media3:media3-exoplayer:$media3Version")
    implementation("androidx.media3:media3-exoplayer-hls:$media3Version")
    implementation("androidx.media3:media3-ui:$media3Version")
    // Lets the remote's media keys, Google Assistant and the system's
    // "now playing" controls drive the player.
    implementation("androidx.media3:media3-session:$media3Version")

    testImplementation("junit:junit:4.13.2")
}

