package io.github.dpsguide.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.IOException;
import java.util.Arrays;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Instrumented smoke tests for the DPS.guide Android application.
 */
@RunWith(AndroidJUnit4.class)
public class DpsGuideInstrumentedTest {

    @Test
    public void packageNameMatchesDpsGuideAppId() {
        Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("io.github.dpsguide.app", appContext.getPackageName());
    }

    @Test
    public void cloudBackupIsDisabledForVaultPrivacy() {
        Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();
        int flags = appContext.getApplicationInfo().flags;
        assertFalse(
            "android:allowBackup must remain false so encrypted vault data is excluded from cloud backups",
            (flags & ApplicationInfo.FLAG_ALLOW_BACKUP) != 0
        );
    }

    @Test
    public void packagedWebBundleAndPdfWorkerAssetsExist() throws IOException {
        Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();
        String[] publicAssets = appContext.getAssets().list("public");
        assertNotNull(publicAssets);
        assertTrue(Arrays.asList(publicAssets).contains("index.html"));
        String[] pdfAssets = appContext.getAssets().list("public/pdf");
        assertNotNull(pdfAssets);
        assertTrue(Arrays.asList(pdfAssets).contains("pdf-extract.worker.mjs"));
    }
}
