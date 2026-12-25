import XCTest
@testable import App

/// Native iOS smoke tests verifying privacy plist settings and bundled web assets.
final class DpsGuideAppTests: XCTestCase {

    func testBundleIdentifierIsConfigured() throws {
        let bundle = Bundle(for: AppDelegate.self)
        let bundleId = try XCTUnwrap(bundle.bundleIdentifier)
        XCTAssertFalse(bundleId.isEmpty)
        XCTAssertEqual(bundle.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String, "DPS.guide")
    }

    func testPrivateStorageAndUsageDescriptionsAreConfigured() {
        let bundle = Bundle(for: AppDelegate.self)
        XCTAssertEqual(bundle.object(forInfoDictionaryKey: "UIFileSharingEnabled") as? Bool, false)
        XCTAssertEqual(bundle.object(forInfoDictionaryKey: "LSSupportsOpeningDocumentsInPlace") as? Bool, false)
        XCTAssertNotNil(bundle.object(forInfoDictionaryKey: "NSFaceIDUsageDescription") as? String)
        XCTAssertNotNil(bundle.object(forInfoDictionaryKey: "NSMicrophoneUsageDescription") as? String)
        XCTAssertNotNil(bundle.object(forInfoDictionaryKey: "NSSpeechRecognitionUsageDescription") as? String)
    }

    func testBundledWebShellAndLocalPdfWorkerExist() {
        let bundle = Bundle(for: AppDelegate.self)
        XCTAssertNotNil(bundle.url(forResource: "index", withExtension: "html", subdirectory: "public"))
        XCTAssertNotNil(
            bundle.url(forResource: "pdf-extract.worker", withExtension: "mjs", subdirectory: "public/pdf")
        )
    }
}
