import mysql.connector
import os

def get_connection():
    return mysql.connector.connect(
        host=os.getenv("MYSQLHOST", "localhost"),
        port=int(os.getenv("MYSQLPORT", "3306")),
        user=os.getenv("MYSQLUSER", "root"),
        password=os.getenv("MYSQLPASSWORD") or os.environ["MYSQL_PASSWORD"],
        database=os.getenv("MYSQLDATABASE", "campus_maintenance")
    )