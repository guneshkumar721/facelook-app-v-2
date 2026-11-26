import sys
import os

sys.path.insert(0, os.path.dirname(__file__))
from export_zip import create_project_zip

if __name__ == '__main__':
    create_project_zip()
