# Adds the home-screen widget, the privacy file and the run-through tests to the Xcode project.
# Runs on a Mac (CocoaPods brings the xcodeproj gem).  ruby scripts/project.rb   Safe to run again.
require "xcodeproj"
app_dir = File.expand_path("../ios/App", __dir__)
project = Xcodeproj::Project.open(File.join(app_dir, "App.xcodeproj"))
app = project.targets.find { |t| t.name == "App" }
group = project.main_group.find_subpath("App", false)

unless group.files.any? { |f| f.path == "PrivacyInfo.xcprivacy" }
  app.resources_build_phase.add_file_reference(group.new_reference("PrivacyInfo.xcprivacy"))
end

unless project.targets.any? { |t| t.name == "HistoryLaneWidget" }
  w = project.new_target(:app_extension, "HistoryLaneWidget", :ios, "17.0")
  g = project.main_group.new_group("HistoryLaneWidget", "../../widget")
  w.source_build_phase.add_file_reference(g.new_reference("HistoryLaneWidget.swift"))
  w.resources_build_phase.add_file_reference(g.new_reference("topics.json"))
  w.build_configurations.each do |c|
    c.build_settings.merge!(
      "PRODUCT_BUNDLE_IDENTIFIER" => "co.vaneeghen.historylane.widget", "PRODUCT_NAME" => "$(TARGET_NAME)",
      "INFOPLIST_FILE" => "HistoryLaneWidget/Info.plist", "GENERATE_INFOPLIST_FILE" => "NO", "SWIFT_VERSION" => "5.0",
      "CODE_SIGN_STYLE" => "Automatic", "MARKETING_VERSION" => "1.0", "CURRENT_PROJECT_VERSION" => "1", "TARGETED_DEVICE_FAMILY" => "1",
      "IPHONEOS_DEPLOYMENT_TARGET" => "17.0", "SKIP_INSTALL" => "YES",
      "LD_RUNPATH_SEARCH_PATHS" => ["$(inherited)", "@executable_path/Frameworks", "@executable_path/../../Frameworks"])
    c.build_settings.delete("ASSETCATALOG_COMPILER_APPICON_NAME")
  end
  app.add_dependency(w)
  embed = app.new_copy_files_build_phase("Embed Foundation Extensions")
  embed.symbol_dst_subfolder_spec = :plug_ins
  embed.add_file_reference(w.product_reference).settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
end

unless project.targets.any? { |t| t.name == "AppUITests" }
  u = project.new_target(:ui_test_bundle, "AppUITests", :ios, "17.0")
  g = project.main_group.new_group("AppUITests", "AppUITests")
  u.source_build_phase.add_file_reference(g.new_reference("RunThrough.swift"))
  sk = project.main_group.new_reference("HistoryLane.storekit")
  u.resources_build_phase.add_file_reference(sk)
  u.add_dependency(app)
  u.build_configurations.each do |c|
    c.build_settings.merge!("TEST_TARGET_NAME" => "App", "PRODUCT_BUNDLE_IDENTIFIER" => "co.vaneeghen.historylane.uitests",
      "GENERATE_INFOPLIST_FILE" => "YES", "SWIFT_VERSION" => "5.0", "PRODUCT_NAME" => "$(TARGET_NAME)", "CODE_SIGN_STYLE" => "Automatic", "TARGETED_DEVICE_FAMILY" => "1")
  end
end
project.save

scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(app)
scheme.set_launch_target(app)
scheme.add_test_target(project.targets.find { |t| t.name == "AppUITests" })
scheme.save_as(project.path, "App", true)
# Running from Xcode uses the pretend store in HistoryLane.storekit, so a purchase can be tried with no Apple account.
file = File.join(project.path, "xcshareddata/xcschemes/App.xcscheme")
xml = File.read(file)
xml.sub!("</LaunchAction>", "<StoreKitConfigurationFileReference identifier = \"../../HistoryLane.storekit\"></StoreKitConfigurationFileReference>\n   </LaunchAction>") unless xml.include?("StoreKitConfiguration")
File.write(file, xml)
puts project.targets.map(&:name).join(", ")
