
from pathlib import Path
from flask import Flask, request, jsonify, send_from_directory
from database import get_connection
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, timedelta


BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"

app = Flask(
    __name__,
    static_folder=str(FRONTEND_DIR),
    static_url_path=""
)
@app.route("/api/login", methods=["POST"])
def admin_login():
    data = request.get_json(silent=True) or {}

    email = data.get("email", "").strip()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            "SELECT * FROM admins WHERE email = %s",
            (email,)
        )

        admin = cursor.fetchone()

        cursor.close()
        connection.close()

        if not admin or not check_password_hash(admin["password"], password):
            return jsonify({"error": "Invalid email or password"}), 401

        return jsonify({"message": "Login successful!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/register", methods=["POST"])
def register_faculty():
    data = request.get_json(silent=True) or {}

    faculty_id = data.get("faculty_id", "").strip()
    email = data.get("email", "").strip()
    password = data.get("password", "")
    confirm_password = data.get("confirm_password", "")

    if not all([faculty_id, email, password, confirm_password]):
        return jsonify({"error": "All required fields must be filled"}), 400

    if password != confirm_password:
        return jsonify({"error": "Passwords do not match"}), 400

    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT faculty_id, email, password_hash
            FROM faculty
            WHERE faculty_id = %s AND email = %s
        """, (faculty_id, email))

        faculty = cursor.fetchone()

        if not faculty:
            cursor.close()
            connection.close()
            return jsonify({
                "error": "Faculty ID or email does not match our records"
            }), 404

        if faculty["password_hash"]:
            cursor.close()
            connection.close()
            return jsonify({
                "error": "This faculty account is already registered"
            }), 409

        password_hash = generate_password_hash(password)

        cursor.execute("""
            UPDATE faculty
            SET password_hash = %s
            WHERE faculty_id = %s
        """, (password_hash, faculty_id))

        connection.commit()
        cursor.close()
        connection.close()

        return jsonify({
            "message": "Registration successful! You can now sign in."
        }), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/")
def home():
    return send_from_directory(str(FRONTEND_DIR), "login.html")


@app.route("/test-db")
def test_db():
    try:
        connection = get_connection()
        cursor = connection.cursor()
        cursor.execute("SELECT DATABASE()")
        result = cursor.fetchone()

        cursor.close()
        connection.close()

        return jsonify({
            "message": "Database connected successfully!",
            "database": result[0]
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ---------------- DEPARTMENTS ----------------

@app.route("/api/departments", methods=["GET"])
def get_departments():
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT * FROM departments ORDER BY department_id")
        departments = cursor.fetchall()

        cursor.close()
        connection.close()

        return jsonify(departments)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/departments", methods=["POST"])
def add_department():
    data = request.get_json(silent=True) or {}

    try:
        connection = get_connection()
        cursor = connection.cursor()

        query = """
            INSERT INTO departments
            (department_id, department_name, hod_name,
             contact_email, status)
            VALUES (%s, %s, %s, %s, %s)
        """

        values = (
            data.get("department_id"),
            data.get("department_name"),
            data.get("hod_name") or None,
            data.get("contact_email") or None,
            data.get("status") or "Active"
        )

        cursor.execute(query, values)
        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({
            "message": "Department added successfully!"
        }), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 400
@app.route("/api/departments/<department_id>", methods=["PUT"])
def update_department(department_id):
    data = request.get_json()

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            UPDATE departments
            SET department_name = %s,
                hod_name = %s,
                contact_email = %s,
                status = %s
            WHERE department_id = %s
        """, (
            data["department_name"],
            data.get("hod_name"),
            data.get("contact_email"),
            data.get("status", "Active"),
            department_id
        ))

        connection.commit()
        cursor.close()
        connection.close()

        return jsonify({"message": "Department updated successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/departments/<department_id>", methods=["DELETE"])
def delete_department(department_id):
    try:
        connection = get_connection()
        cursor = connection.cursor()

        for table in ["faculty", "subjects", "classes"]:
            cursor.execute(
                f"SELECT COUNT(*) FROM {table} WHERE department_id = %s",
                (department_id,)
            )

            if cursor.fetchone()[0] > 0:
                cursor.close()
                connection.close()
                return jsonify({
                    "error": f"Cannot delete department. Remove its linked {table} records first."
                }), 400

        cursor.execute(
            "DELETE FROM departments WHERE department_id = %s",
            (department_id,)
        )

        connection.commit()
        cursor.close()
        connection.close()

        return jsonify({"message": "Department deleted successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ---------------- FACULTY ----------------

@app.route("/api/faculty", methods=["GET"])
def get_faculty():
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        query = """
            SELECT
                f.faculty_id,
                f.name,
                f.email,
                f.phone,
                f.department_id,
                d.department_name,
                f.designation,
                f.joining_date,
                f.status
            FROM faculty f
            LEFT JOIN departments d
                ON f.department_id = d.department_id
            ORDER BY f.faculty_id
        """

        cursor.execute(query)
        faculty_members = cursor.fetchall()

        # Convert dates into JSON-friendly strings
        for member in faculty_members:
            if member["joining_date"]:
                member["joining_date"] = member["joining_date"].isoformat()

        cursor.close()
        connection.close()

        return jsonify(faculty_members)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/faculty", methods=["POST"])
def add_faculty():
    data = request.get_json(silent=True) or {}

    try:
        connection = get_connection()
        cursor = connection.cursor()

        query = """
            INSERT INTO faculty
            (faculty_id, name, email, phone, department_id,
             designation, joining_date, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """

        joining_date = data.get("joining_date") or None

        values = (
            data.get("faculty_id"),
            data.get("name"),
            data.get("email") or None,
            data.get("phone") or None,
            data.get("department_id") or None,
            data.get("designation") or None,
            joining_date,
            data.get("status") or "Active"
        )

        cursor.execute(query, values)
        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({
            "message": "Faculty added successfully!"
        }), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 400
@app.route("/api/faculty/<faculty_id>", methods=["PUT"])
def update_faculty(faculty_id):
    data = request.get_json(silent=True) or {}

    try:
        connection = get_connection()
        cursor = connection.cursor()

        query = """
            UPDATE faculty
            SET name=%s,
                email=%s,
                phone=%s,
                department_id=%s,
                designation=%s,
                joining_date=%s,
                status=%s
            WHERE faculty_id=%s
        """

        values = (
            data.get("name"),
            data.get("email") or None,
            data.get("phone") or None,
            data.get("department_id") or None,
            data.get("designation") or None,
            data.get("joining_date") or None,
            data.get("status") or "Active",
            faculty_id
        )

        cursor.execute(query, values)
        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({"message": "Faculty updated successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400


@app.route("/api/faculty/<faculty_id>", methods=["DELETE"])
def delete_faculty(faculty_id):
    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT COUNT(*) FROM workload_allocations WHERE faculty_id=%s",
            (faculty_id,)
        )

        count = cursor.fetchone()[0]

        if count > 0:
            cursor.close()
            connection.close()
            return jsonify({
                "error": "Cannot delete faculty. Remove their workload allocations first."
            }), 400

        cursor.execute(
            "DELETE FROM faculty WHERE faculty_id=%s",
            (faculty_id,)
        )

        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({"message": "Faculty deleted successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400
# ---------------- SUBJECTS ----------------

@app.route("/api/subjects", methods=["GET"])
def get_subjects():
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        query = """
            SELECT
                s.subject_id,
                s.subject_name,
                s.subject_code,
                s.department_id,
                d.department_name,
                s.semester,
                s.credits,
                s.weekly_hours,
                s.status
            FROM subjects s
            LEFT JOIN departments d
                ON s.department_id = d.department_id
            ORDER BY s.subject_code
        """

        cursor.execute(query)
        subjects = cursor.fetchall()

        cursor.close()
        connection.close()

        return jsonify(subjects)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/subjects", methods=["POST"])
def add_subject():
    data = request.get_json(silent=True) or {}

    try:
        connection = get_connection()
        cursor = connection.cursor()

        query = """
            INSERT INTO subjects
            (subject_id, subject_name, subject_code,
             department_id, semester, credits,
             weekly_hours, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """

        values = (
            data.get("subject_id"),
            data.get("subject_name"),
            data.get("subject_code"),
            data.get("department_id") or None,
            data.get("semester") or None,
            data.get("credits") or None,
            data.get("weekly_hours") or 0,
            data.get("status") or "Active"
        )

        cursor.execute(query, values)
        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({
            "message": "Subject added successfully!"
        }), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/subjects/<subject_id>", methods=["PUT"])
def update_subject(subject_id):
    data = request.get_json(silent=True) or {}

    try:
        connection = get_connection()
        cursor = connection.cursor()

        query = """
            UPDATE subjects
            SET subject_name = %s,
                subject_code = %s,
                department_id = %s,
                semester = %s,
                credits = %s,
                weekly_hours = %s,
                status = %s
            WHERE subject_id = %s
        """

        values = (
            data.get("subject_name"),
            data.get("subject_code"),
            data.get("department_id") or None,
            data.get("semester") or None,
            data.get("credits") or None,
            data.get("weekly_hours") or 0,
            data.get("status") or "Active",
            subject_id
        )

        cursor.execute(query, values)
        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({"message": "Subject updated successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400


@app.route("/api/subjects/<subject_id>", methods=["DELETE"])
def delete_subject(subject_id):
    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute(
            "DELETE FROM subjects WHERE subject_id = %s",
            (subject_id,)
        )

        if cursor.rowcount == 0:
            cursor.close()
            connection.close()
            return jsonify({"error": "Subject not found"}), 404

        connection.commit()
        cursor.close()
        connection.close()

        return jsonify({"message": "Subject deleted successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/classes", methods=["GET"])
def get_classes():
    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    cursor.execute("""
        SELECT c.class_id, c.department_id, d.department_name,
               c.programme, c.semester, c.section,
               c.academic_year, c.student_count
        FROM classes c
        LEFT JOIN departments d
        ON c.department_id = d.department_id
    """)

    classes = cursor.fetchall()

    cursor.close()
    connection.close()

    return jsonify(classes)



   
@app.route("/api/classes", methods=["POST"])
def add_class():
    data = request.get_json()

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO classes
            (department_id, programme, semester, section,
             academic_year, student_count)
            VALUES (
                (SELECT department_id FROM departments
                 WHERE department_name = %s LIMIT 1),
                %s, %s, %s, %s, %s
            )
        """, (
            data["department_name"],
            data["programme"],
            data["semester"],
            data["section"],
            data["academic_year"],
            data["student_count"]
        ))

        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({
            "message": "Class added successfully!"
        }), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/classes/<int:class_id>", methods=["DELETE"])
def delete_class(class_id):
    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute(
            "DELETE FROM classes WHERE class_id = %s",
            (class_id,)
        )

        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Class not found"}), 404

        cursor.close()
        connection.close()

        return jsonify({"message": "Class deleted successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/classes/<int:class_id>", methods=["PUT"])
def update_class(class_id):
    data = request.get_json()

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT department_id FROM departments WHERE department_name = %s LIMIT 1",
            (data["department_name"],)
        )
        department = cursor.fetchone()

        if not department:
            cursor.close()
            connection.close()
            return jsonify({"error": "Department not found"}), 404

        cursor.execute("""
            UPDATE classes
            SET department_id = %s,
                programme = %s,
                semester = %s,
                section = %s,
                academic_year = %s,
                student_count = %s
            WHERE class_id = %s
        """, (
            department[0],
            data["programme"],
            data["semester"],
            data["section"],
            data["academic_year"],
            data["student_count"],
            class_id
        ))

        connection.commit()
        cursor.close()
        connection.close()

        return jsonify({"message": "Class updated successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400
@app.route("/api/allocations", methods=["GET"])
def get_allocations():
    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    cursor.execute("""
        SELECT
            a.allocation_id,
            f.name AS faculty_name,
            s.subject_name,
            c.programme,
            c.semester,
            c.section,
            a.lecture_hours,
            a.lab_hours,
            (a.lecture_hours + a.lab_hours) AS total_hours
        FROM workload_allocations a
        JOIN faculty f ON a.faculty_id = f.faculty_id
        JOIN subjects s ON a.subject_id = s.subject_id
        JOIN classes c ON a.class_id = c.class_id
    """)

    allocations = cursor.fetchall()
    cursor.close()
    connection.close()

    return jsonify(allocations)


@app.route("/api/allocations", methods=["POST"])
def add_allocation():
    data = request.get_json()

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO workload_allocations
            (faculty_id, subject_id, class_id,
             lecture_hours, lab_hours, academic_year)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, (
            data["faculty_id"],
            data["subject_id"],
            data["class_id"],
            data["lecture_hours"],
            data["lab_hours"],
            data["academic_year"]
        ))

        connection.commit()
        cursor.close()
        connection.close()

        return jsonify({"message": "Allocation saved successfully!"}), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/allocations/<int:allocation_id>", methods=["DELETE"])
def delete_allocation(allocation_id):
    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT COUNT(*) FROM timetable WHERE allocation_id = %s",
            (allocation_id,)
        )

        count = cursor.fetchone()[0]

        if count > 0:
            cursor.close()
            connection.close()
            return jsonify({
                "error": "Cannot delete allocation. Remove its timetable entries first."
            }), 400

        cursor.execute(
            "DELETE FROM workload_allocations WHERE allocation_id = %s",
            (allocation_id,)
        )

        connection.commit()

        if cursor.rowcount == 0:
            cursor.close()
            connection.close()
            return jsonify({"error": "Allocation not found"}), 404

        cursor.close()
        connection.close()

        return jsonify({"message": "Allocation deleted successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/allocations/<int:allocation_id>", methods=["PUT"])
def update_allocation(allocation_id):
    data = request.get_json()

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            UPDATE workload_allocations
            SET lecture_hours = %s,
                lab_hours = %s,
                academic_year = %s
            WHERE allocation_id = %s
        """, (
            data["lecture_hours"],
            data["lab_hours"],
            data["academic_year"],
            allocation_id
        ))

        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Allocation not found or unchanged"}), 404

        cursor.close()
        connection.close()

        return jsonify({"message": "Allocation updated successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route("/api/workload", methods=["GET"])
def get_workload():
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                f.faculty_id,
                f.name AS faculty_name,
                d.department_name,
                COUNT(DISTINCT a.subject_id) AS total_subjects,
                COALESCE(SUM(a.lecture_hours), 0) AS lecture_hours,
                COALESCE(SUM(a.lab_hours), 0) AS lab_hours,
                COALESCE(SUM(a.lecture_hours + a.lab_hours), 0) AS total_hours
            FROM faculty f
            LEFT JOIN departments d
                ON f.department_id = d.department_id
            LEFT JOIN workload_allocations a
                ON f.faculty_id = a.faculty_id
            GROUP BY f.faculty_id, f.name, d.department_name
        """)

        workload = cursor.fetchall()

        cursor.close()
        connection.close()

        return jsonify(workload)

    except Exception as e:
        return jsonify({"error": str(e)}), 500
@app.route("/api/timetable", methods=["GET"])
def get_timetable():
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
    SELECT
        t.timetable_id,
        a.faculty_id,
        t.day_of_week,
        t.start_time,
        t.end_time,
        t.room,
        f.name AS faculty_name,
        s.subject_name,
        c.programme,
        c.semester,
        c.section
    FROM timetable t
    JOIN workload_allocations a
        ON t.allocation_id = a.allocation_id
    JOIN faculty f
        ON a.faculty_id = f.faculty_id
    JOIN subjects s
        ON a.subject_id = s.subject_id
    JOIN classes c
        ON a.class_id = c.class_id
    ORDER BY
        FIELD(t.day_of_week,
        'Monday', 'Tuesday', 'Wednesday',
        'Thursday', 'Friday', 'Saturday'),
        t.start_time
""")

        timetable = cursor.fetchall()

        cursor.close()
        connection.close()

        for item in timetable:
            item["start_time"] = str(item["start_time"])
            item["end_time"] = str(item["end_time"])

        return jsonify(timetable)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/timetable", methods=["POST"])
def add_timetable():
    data = request.get_json()

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO timetable
            (allocation_id, day_of_week, start_time, end_time, room)
            VALUES (%s, %s, %s, %s, %s)
        """, (
            data["allocation_id"],
            data["day_of_week"],
            data["start_time"],
            data["end_time"],
            data.get("room")
        ))

        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({"message": "Timetable entry added successfully!"}), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 400
@app.route("/api/timetable/<int:timetable_id>", methods=["DELETE"])
def delete_timetable(timetable_id):
    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute(
            "DELETE FROM timetable WHERE timetable_id = %s",
            (timetable_id,)
        )

        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Timetable entry not found"}), 404

        cursor.close()
        connection.close()

        return jsonify({"message": "Timetable entry deleted successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400
@app.route("/api/timetable/<int:timetable_id>", methods=["PUT"])
def update_timetable(timetable_id):
    data = request.get_json()

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            UPDATE timetable
            SET day_of_week = %s,
                start_time = %s,
                end_time = %s,
                room = %s
            WHERE timetable_id = %s
        """, (
            data["day_of_week"],
            data["start_time"],
            data["end_time"],
            data.get("room"),
            timetable_id
        ))

        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Entry not found or unchanged"}), 404

        cursor.close()
        connection.close()

        return jsonify({"message": "Timetable updated successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 400
@app.route("/api/dashboard-stats", methods=["GET"])
def dashboard_stats():
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("SELECT COUNT(*) AS total FROM faculty")
        faculty = cursor.fetchone()["total"]

        cursor.execute("SELECT COUNT(*) AS total FROM departments")
        departments = cursor.fetchone()["total"]

        cursor.execute("SELECT COUNT(*) AS total FROM subjects")
        subjects = cursor.fetchone()["total"]

        cursor.execute("SELECT COUNT(*) AS total FROM workload_allocations")
        allocations = cursor.fetchone()["total"]

        cursor.execute("""
            SELECT COALESCE(SUM(lecture_hours + lab_hours), 0) AS total
            FROM workload_allocations
        """)
        weekly_hours = cursor.fetchone()["total"]

        cursor.close()
        connection.close()

        return jsonify({
            "total_faculty": faculty,
            "total_departments": departments,
            "total_subjects": subjects,
            "total_allocations": allocations,
            "weekly_hours": weekly_hours
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500 


@app.route("/api/settings", methods=["GET"])
def get_settings():
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            "SELECT * FROM system_settings WHERE id = 1"
        )

        settings = cursor.fetchone()

        cursor.close()
        connection.close()

        return jsonify(settings or {})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/settings", methods=["POST"])
def save_settings():
    data = request.get_json(silent=True) or {}

    required_fields = [
        "college_name",
        "institution_code",
        "admin_email",
        "academic_year",
        "weekly_workload_limit",
        "working_days"
    ]

    for field in required_fields:
        if data.get(field) is None or str(data[field]).strip() == "":
            return jsonify({"error": f"{field} is required"}), 400

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO system_settings
            (id, college_name, institution_code, admin_email,
             academic_year, weekly_workload_limit, working_days)
            VALUES (1, %s, %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
                college_name = VALUES(college_name),
                institution_code = VALUES(institution_code),
                admin_email = VALUES(admin_email),
                academic_year = VALUES(academic_year),
                weekly_workload_limit = VALUES(weekly_workload_limit),
                working_days = VALUES(working_days)
        """, (
            data["college_name"].strip(),
            data["institution_code"].strip(),
            data["admin_email"].strip(),
            data["academic_year"].strip(),
            int(data["weekly_workload_limit"]),
            int(data["working_days"])
        ))

        connection.commit()

        cursor.close()
        connection.close()

        return jsonify({"message": "Settings saved successfully!"})

    except Exception as e:
        return jsonify({"error": str(e)}), 500

# FACULTY LEAVE API

@app.route("/api/leaves", methods=["POST"])
def add_faculty_leave():
    data = request.get_json()

    faculty_id = data.get("faculty_id")
    start_date = data.get("start_date")
    end_date = data.get("end_date")

    if not faculty_id or not start_date or not end_date:
        return jsonify({"error": "Please fill all fields"}), 400

    if start_date > end_date:
        return jsonify({"error": "End date cannot be before start date"}), 400

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO faculty_leaves
            (faculty_id, start_date, end_date)
            VALUES (%s, %s, %s)
        """, (faculty_id, start_date, end_date))

        connection.commit()
        leave_id = cursor.lastrowid

        cursor.close()
        connection.close()

        return jsonify({
            "message": "Leave recorded successfully!",
            "leave_id": leave_id
        }), 201

    except Exception as e:
        return jsonify({"error": str(e)}), 400
   # FIND SUBSTITUTE TEACHERS

@app.route("/api/leaves/<int:leave_id>/suggestions", methods=["GET"])
def get_substitute_suggestions(leave_id):

    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)

        # Get leave details
        cursor.execute("""
            SELECT faculty_id, start_date, end_date
            FROM faculty_leaves
            WHERE leave_id = %s
        """, (leave_id,))

        leave = cursor.fetchone()

        if not leave:
            cursor.close()
            connection.close()
            return jsonify({"error": "Leave record not found"}), 404

        absent_faculty_id = leave["faculty_id"]
        start_date = leave["start_date"]
        end_date = leave["end_date"]

        # Get classes of absent faculty
        cursor.execute("""
            SELECT
                t.timetable_id,
                t.day_of_week,
                t.start_time,
                t.end_time,
                s.subject_name,
                c.programme,
                c.semester,
                c.section
            FROM timetable t
            JOIN workload_allocations a
                ON t.allocation_id = a.allocation_id
            JOIN subjects s
                ON a.subject_id = s.subject_id
            JOIN classes c
                ON a.class_id = c.class_id
            WHERE a.faculty_id = %s
        """, (absent_faculty_id,))

        absent_classes = cursor.fetchall()

        # Get all active faculty
        cursor.execute("""
            SELECT faculty_id, name
            FROM faculty
            WHERE status = 'Active'
              AND faculty_id != %s
        """, (absent_faculty_id,))

        faculty_list = cursor.fetchall()

        suggestions = []
        current_date = start_date

        while current_date <= end_date:

            day_name = current_date.strftime("%A")

            for item in absent_classes:

                if item["day_of_week"] != day_name:
                    continue

                suggestions.append({
                    "date": str(current_date),
                    "day": day_name,
                    "timetable_id": item["timetable_id"],
                    "subject": item["subject_name"],
                    "class": (
                        f'{item["programme"]} '
                        f'{item["semester"]}-'
                        f'{item["section"]}'
                    ),
                    "start_time": str(item["start_time"]),
                    "end_time": str(item["end_time"]),
                    "substitute_name": (
                        faculty_list[0]["name"]
                        if faculty_list else None
                    ),
                    "message": (
                        "No substitute available"
                        if not faculty_list else ""
                    )
                })

            current_date += timedelta(days=1)

        cursor.close()
        connection.close()

        return jsonify(suggestions)

    except Exception as e:
        return jsonify({"error": str(e)}), 500
if __name__ == "__main__":
    app.run(debug=True)



