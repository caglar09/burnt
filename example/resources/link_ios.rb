# Fixture-only; CocoaPods installs the xcodeproj gem.
require 'xcodeproj'
require 'pathname'
project_path=File.expand_path(ARGV.fetch(0))
root=File.dirname(project_path)
project=Xcodeproj::Project.open(project_path)
targets=project.targets.select{|t| t.product_type=='com.apple.product-type.application'}
abort 'Expected one application target' unless targets.length==1
target=targets.first
group=project.main_group.groups.find{|g|g.path=='BurntThemeLabResources'} || project.main_group.new_group('BurntThemeLabResources','BurntThemeLabResources')
['ABeeZee-Regular.ttf','OFL.txt'].each do |name|
  ref=group.files.find{|f|f.path==name} || group.new_file(name)
  target.resources_build_phase.add_file_reference(ref,true) unless target.resources_build_phase.files_references.include?(ref)
end
plists=target.build_configurations.map{|c|c.build_settings['INFOPLIST_FILE']}.compact.uniq
abort 'Missing fixture Info.plist' if plists.empty?
plists.each do |entry|
  path=entry.gsub('$(SRCROOT)',root).gsub('$(PROJECT_DIR)',root).gsub('$(TARGET_NAME)',target.name)
  path=File.expand_path(path,root)
  abort 'Unexpected Info.plist location' unless path.start_with?(root + File::SEPARATOR) && File.file?(path)
  plist=Xcodeproj::Plist.read_from_path(path)
  fonts=Array(plist['UIAppFonts'])
  fonts << 'ABeeZee-Regular.ttf' unless fonts.include?('ABeeZee-Regular.ttf')
  plist['UIAppFonts']=fonts
  Xcodeproj::Plist.write_to_path(plist,path)
end
project.save
puts 'Theme Lab font and license linked into fixture application'
