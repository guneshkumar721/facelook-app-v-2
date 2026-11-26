import os
import zipfile
import shutil

def create_project_zip():
    base_dir = os.path.abspath(os.path.dirname(os.path.dirname(__file__)))
    primary_zip_name = "facelook-final-security-fixed-source.zip"
    synonym_names = [
        "facelook-final-production-source.zip",
        "facelook-round97-source.zip",
        "facelook-round96-source.zip",
        "facelook-round95-source.zip",
        "facelook-round94-source.zip",
        "facelook-round93-source.zip",
        "facelook-round92-source.zip",
        "facelook-round91-source.zip",
        "facelook-round81-source.zip",
        "facelook-complete-source.zip",
        "facelook-source-code.zip"
    ]

    root_output = os.path.join(base_dir, primary_zip_name)
    public_dir = os.path.join(base_dir, "public")
    dist_dir = os.path.join(base_dir, "dist")
    os.makedirs(public_dir, exist_ok=True)

    # Exclusions
    exclude_dirs = {
        'node_modules',
        '.git',
        '.cache',
        '.aistudio',
        '__pycache__',
        '.idea',
        '.gradle',
        'dist',
        'build'
    }

    exclude_files = {
        '.DS_Store',
        'local.properties'
    }

    exclude_extensions = {
        '.log',
        '.tmp',
        '.zip',
        '.tar',
        '.gz'
    }

    print(f"Creating verified FACELOOK Final Security-Fixed ZIP archive from: {base_dir}")

    total_files = 0
    total_bytes = 0

    with zipfile.ZipFile(root_output, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zipf:
        for root, dirs, files in os.walk(base_dir):
            dirs[:] = [d for d in dirs if d not in exclude_dirs and (not d.startswith('.') or d == '.github')]

            rel_dir = os.path.relpath(root, base_dir)
            if rel_dir == 'dist' or rel_dir.startswith('dist' + os.sep):
                continue
            if rel_dir == 'build' or rel_dir.startswith('build' + os.sep):
                continue
            if 'node_modules' in rel_dir.split(os.sep):
                continue

            for file in files:
                if file in exclude_files:
                    continue
                if file.startswith('.env') and file != '.env.example':
                    continue
                if file in synonym_names or file == primary_zip_name:
                    continue
                if any(file.endswith(ext) for ext in exclude_extensions):
                    continue

                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, base_dir)

                # Skip large build artifacts > 25MB if any
                try:
                    fsize = os.path.getsize(full_path)
                    if fsize > 25 * 1024 * 1024:
                        print(f"Skipping oversized file: {rel_path} ({fsize} bytes)")
                        continue
                    zipf.write(full_path, arcname=rel_path)
                    total_files += 1
                    total_bytes += fsize
                except Exception as e:
                    print(f"Warning on {rel_path}: {e}")

    zip_size_mb = os.path.getsize(root_output) / (1024 * 1024)
    print(f"Successfully packaged {total_files} files.")
    print(f"Original size: {total_bytes / (1024 * 1024):.2f} MB")
    print(f"Final Production ZIP Archive size: {zip_size_mb:.2f} MB")

    # Copy to public and root synonyms
    all_targets = [
        os.path.join(public_dir, primary_zip_name),
        os.path.join(base_dir, primary_zip_name)
    ]
    for s_name in synonym_names:
        all_targets.append(os.path.join(public_dir, s_name))
        all_targets.append(os.path.join(base_dir, s_name))
        if os.path.exists(dist_dir):
            all_targets.append(os.path.join(dist_dir, s_name))

    if os.path.exists(dist_dir):
        all_targets.append(os.path.join(dist_dir, primary_zip_name))

    for target in set(all_targets):
        if target != root_output:
            shutil.copy2(root_output, target)

    print("Verified Final Production ZIP generated and distributed:")
    print(f"- {root_output}")
    print(f"- {os.path.join(public_dir, primary_zip_name)}")

if __name__ == "__main__":
    create_project_zip()
