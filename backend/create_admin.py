
from database import get_connection
from werkzeug.security import generate_password_hash
from getpass import getpass

email = input("Enter admin email: ").strip()
password = getpass("Enter admin password: ")

if not email or not password:
    print("Email and password cannot be empty.")
else:
    try:
        connection = get_connection()
        cursor = connection.cursor()

        hashed_password = generate_password_hash(password)

        cursor.execute(
            "INSERT INTO admins (email, password) VALUES (%s, %s)",
            (email, hashed_password)
        )

        connection.commit()

        print("Admin account created successfully!")

        cursor.close()
        connection.close()

    except Exception as e:
        print("Error:", e)
