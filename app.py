from flask import Flask
from backend.post import post_api
from backend.get import get_api
from backend.patch import patch_api

app = Flask(__name__)

app.register_blueprint(post_api)
app.register_blueprint(get_api)
app.register_blueprint(patch_api)

@app.route("/")
def home():
    return "Campus Maintenance Tracker - CH. Vasanth Keerthan"

if __name__ == "__main__":
    app.run()