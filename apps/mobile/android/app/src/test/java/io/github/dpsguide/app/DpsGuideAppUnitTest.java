package io.github.dpsguide.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import com.getcapacitor.BridgeActivity;
import org.junit.Test;

/**
 * Real JVM unit tests for the DPS.guide Android shell.
 */
public class DpsGuideAppUnitTest {

    @Test
    public void mainActivityExtendsCapacitorBridgeActivity() {
        assertTrue(
            "MainActivity must extend Capacitor BridgeActivity",
            BridgeActivity.class.isAssignableFrom(MainActivity.class)
        );
    }

    @Test
    public void applicationPackageMatchesDeclaredNamespace() {
        assertEquals("io.github.dpsguide.app", MainActivity.class.getPackage().getName());
        assertEquals("io.github.dpsguide.app", BuildConfig.APPLICATION_ID);
        assertNotNull(BuildConfig.VERSION_NAME);
    }
}
