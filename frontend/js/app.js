
console.log("APP JS LOADED");
document.addEventListener("DOMContentLoaded", function () {

    // Current date
    const dateElement = document.getElementById("current-date");

    if (dateElement) {
        dateElement.textContent = new Date().toLocaleDateString();
    }

    // Sidebar active link
    const currentPage = window.location.pathname.split("/").pop();

    document.querySelectorAll(".sidebar a").forEach(link => {
        if (link.getAttribute("href") === currentPage) {
            link.classList.add("active");
        }
    });

    // Load database records
    loadDepartments();
    loadFaculty();
    loadSubjects();
    loadClasses();
    loadAllocationDropdowns();
    loadAllocations();
    loadWorkload();
    loadTimetableDropdown();
    loadTimetable();
    const timetableForm = document.getElementById("timetable-form");

if (timetableForm) {
    timetableForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const formData = new FormData(timetableForm);

        const data = {
            allocation_id: formData.get("allocation_id"),
            day_of_week: formData.get("day_of_week"),
            start_time: formData.get("start_time"),
            end_time: formData.get("end_time"),
            room: formData.get("room")
        };

        if (data.start_time >= data.end_time) {
            alert("End time must be after start time.");
            return;
        }

        try {
            const response = await fetch("/api/timetable", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) throw new Error(result.error);

            alert(result.message);

            timetableForm.reset();
            await loadTimetable();

        } catch (error) {
            alert("Error: " + error.message);
        }
    });
}
    const allocationForm = document.getElementById("allocation-form");

if (allocationForm) {
    allocationForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const formData = new FormData(allocationForm);

        const data = {
            faculty_id: formData.get("faculty_id"),
            subject_id: formData.get("subject_id"),
            class_id: formData.get("class_id"),
            lecture_hours: formData.get("lecture_hours"),
            lab_hours: formData.get("lab_hours"),
            academic_year: formData.get("academic_year")
        };

        try {
            const response = await fetch("/api/allocations", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) throw new Error(result.error);

            alert(result.message);
            allocationForm.reset();

            await loadAllocations();

        } catch (error) {
            alert("Error: " + error.message);
        }
    });
}

    // Department form

let editingDepartmentId = null;

const departmentForm = document.getElementById("department-form");

// Add / Update Department
if (departmentForm) {

    departmentForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const data = Object.fromEntries(new FormData(departmentForm));

        const url = editingDepartmentId
            ? `/api/departments/${encodeURIComponent(editingDepartmentId)}`
            : "/api/departments";

        try {
            const response = await fetch(url, {
                method: editingDepartmentId ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) throw new Error(result.error);

            alert(result.message);

            departmentForm.reset();
            editingDepartmentId = null;

            await loadDepartments();

        } catch (error) {
            alert("Error: " + error.message);
        }
    });

    departmentForm.addEventListener("reset", function () {
        editingDepartmentId = null;
    });
}


// Edit Department
async function editDepartment(id) {

    try {
        const response = await fetch("/api/departments");
        const departments = await response.json();

        const dept = departments.find(
            department => String(department.department_id) === String(id)
        );

        if (!dept) throw new Error("Department not found");

        departmentForm.elements["department_id"].value = dept.department_id;
        departmentForm.elements["department_name"].value = dept.department_name;
        departmentForm.elements["hod_name"].value = dept.hod_name || "";
        departmentForm.elements["contact_email"].value = dept.contact_email || "";
        departmentForm.elements["status"].value = dept.status || "Active";

        editingDepartmentId = id;

        document.getElementById("department-form-section").scrollIntoView({
            behavior: "smooth"
        });

    } catch (error) {
        alert("Error: " + error.message);
    }
}


// Delete Department
async function deleteDepartment(id) {

    if (!confirm("Are you sure you want to delete this department?")) {
        return;
    }

    try {
        populateDepartmentDropdown("class-department", departments, "Select Department");
        const response = await fetch(
            `/api/departments/${encodeURIComponent(id)}`,
            {
                method: "DELETE"
            }
        );

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);

        await loadDepartments();

    } catch (error) {
        alert("Error: " + error.message);
    }
}


// Make functions accessible to HTML buttons
window.editDepartment = editDepartment;
window.deleteDepartment = deleteDepartment;


    // Faculty form
    let editingFacultyId = null;
    const facultyForm = document.getElementById("faculty-details-form");

    if (facultyForm) {
        facultyForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            const data = {
                faculty_id: facultyForm.elements["facultyId"].value.trim(),
                name: facultyForm.elements["name"].value.trim(),
                email: facultyForm.elements["email"].value.trim(),
                phone: facultyForm.elements["phone"].value.trim(),
                department_id: facultyForm.elements["department"].value,
                designation: facultyForm.elements["designation"].value,
                joining_date: facultyForm.elements["joiningDate"].value,
                status: facultyForm.elements["status"].value
            };

            try {
                const url = editingFacultyId
    ? `/api/faculty/${encodeURIComponent(editingFacultyId)}`
    : "/api/faculty";

const response = await fetch(url, {
    method: editingFacultyId ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
});

                const result = await response.json();

                if (!response.ok) throw new Error(result.error);

                alert(result.message);
                facultyForm.reset();
                editingFacultyId = null;
                await loadFaculty();

            } catch (error) {
                alert("Error: " + error.message);
            }
        });
    }

    // Subject form

let editingSubjectId = null;

const subjectForm = document.getElementById("subject-form");

if (subjectForm) {
    subjectForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(subjectForm);
        const subjectCode = formData.get("subject_code").trim();

        const data = {
            subject_id: subjectCode,
            subject_code: subjectCode,
            subject_name: formData.get("subject_name").trim(),
            department_id: formData.get("department_id"),
            semester: formData.get("semester"),
            credits: formData.get("credits"),
            weekly_hours: formData.get("weekly_hours"),
            status: "Active"
        };

        const url = editingSubjectId
            ? `/api/subjects/${encodeURIComponent(editingSubjectId)}`
            : "/api/subjects";

        try {
            const response = await fetch(url, {
                method: editingSubjectId ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) throw new Error(result.error);

            alert(result.message);

            subjectForm.reset();
            editingSubjectId = null;

            await loadSubjects();

        } catch (error) {
            alert("Error: " + error.message);
        }
    });

    subjectForm.addEventListener("reset", function () {
        editingSubjectId = null;
    });
}

// Class form
const classForm = document.getElementById("class-details-form");

if (classForm) {
    classForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(classForm);

        const departmentSelect = document.getElementById("class-department");

        const data = {
            department_id: formData.get("department_id"),
            department_name: departmentSelect.options[departmentSelect.selectedIndex].text,
            programme: formData.get("programme").trim(),
            semester: formData.get("semester"),
            section: formData.get("section").trim(),
            academic_year: formData.get("academic_year").trim(),
            student_count: formData.get("student_count")
        };

        try {
            const response = await fetch("/api/classes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Unable to save class");
            }

            alert(result.message);
            classForm.reset();
            await loadClasses();

    
        } catch (error) {
            alert("Error: " + error.message);
        }
    });
}
    // Faculty search
    const facultySearch = document.getElementById("faculty-search");

    if (facultySearch) {
        facultySearch.addEventListener("input", filterFaculty);
    }

    // Faculty filters
    const facultyDepartmentFilter = document.getElementById(
        "faculty-department-filter"
    );

    const facultyStatusFilter = document.getElementById(
        "faculty-status-filter"
    );

    if (facultyDepartmentFilter) {
        facultyDepartmentFilter.addEventListener("change", filterFaculty);
    }

    if (facultyStatusFilter) {
        facultyStatusFilter.addEventListener("change", filterFaculty);
    }

    // Subject search and filters
    const subjectSearch = document.getElementById("subject-search");
    const subjectDepartmentFilter = document.getElementById(
        "subject-department-filter"
    );
    const subjectSemesterFilter = document.getElementById(
        "subject-semester-filter"
    );

    if (subjectSearch) {
        subjectSearch.addEventListener("input", filterSubjects);
    }

    if (subjectDepartmentFilter) {
        subjectDepartmentFilter.addEventListener("change", filterSubjects);
    }

    if (subjectSemesterFilter) {
        subjectSemesterFilter.addEventListener("change", filterSubjects);
    }

    // Other search inputs
    document.querySelectorAll(".search-input").forEach(input => {
        if (
            input.id !== "faculty-search" &&
            input.id !== "subject-search"
        ) {
            input.addEventListener("input", function () {
                const searchText = this.value.toLowerCase();

                document.querySelectorAll("table tbody tr").forEach(row => {
                    row.style.display = row.textContent.toLowerCase()
                        .includes(searchText) ? "" : "none";
                });
            });
        }
    });

    // Print
    const printButton = document.getElementById("print-report");

    if (printButton) {
        printButton.addEventListener("click", () => window.print());
    }

    // Logout
    const logoutButton = document.getElementById("logout");

    if (logoutButton) {
        logoutButton.addEventListener("click", function () {
            window.location.href = "login.html";
        });
    }

    updateDashboard();
});


// ---------------- DEPARTMENTS ----------------


async function loadDepartments() {
    try {
        const [departmentResponse, facultyResponse] = await Promise.all([
            fetch("/api/departments"),
            fetch("/api/faculty")
        ]);

        if (!departmentResponse.ok || !facultyResponse.ok) {
            throw new Error("Unable to load departments or faculty");
        }

        const departments = await departmentResponse.json();
        const faculty = await facultyResponse.json();

        const departmentList = document.getElementById("department-list");

        if (departmentList) {
            departmentList.innerHTML = "";

            departments.forEach(dept => {

                const facultyCount = faculty.filter(
                    member => String(member.department_id) === String(dept.department_id)
                ).length;

                const row = document.createElement("tr");

                row.innerHTML = `
                    <td>${escapeHTML(dept.department_id)}</td>
                    <td>${escapeHTML(dept.department_name)}</td>
                    <td>${escapeHTML(dept.hod_name || "-")}</td>
                    <td>${facultyCount}</td>
                    <td>${escapeHTML(dept.status || "Active")}</td>
                    <td>
                        <button class="btn" onclick="editDepartment('${escapeHTML(dept.department_id)}')">Edit</button>
                        <button class="btn" onclick="deleteDepartment('${escapeHTML(dept.department_id)}')">Delete</button>
                    </td>
                `;

                departmentList.appendChild(row);
            });
        }

        populateDepartmentDropdown("faculty-department", departments, "Select Department");
        populateDepartmentDropdown("faculty-department-filter", departments, "All departments");
        populateDepartmentDropdown("subject-department", departments, "Select department");
        populateDepartmentDropdown("subject-department-filter", departments, "All departments");
        populateDepartmentDropdown("class-department", departments, "Select Department");
        updateDashboard();

    } catch (error) {
        console.error("Department loading error:", error);
    }
}



// ---------------- FACULTY ----------------


async function loadFaculty() {
    try {
        const response = await fetch("/api/faculty");

        if (!response.ok) throw new Error("Unable to load faculty");

        const facultyMembers = await response.json();

        const facultyList = document.getElementById("faculty-list");

        if (facultyList) {
            facultyList.innerHTML = "";

            facultyMembers.forEach(faculty => {
                const row = document.createElement("tr");

                row.dataset.department = faculty.department_id || "";
                row.dataset.status = faculty.status || "";

                row.innerHTML = `
                    <td>${escapeHTML(faculty.faculty_id)}</td>
                    <td>${escapeHTML(faculty.name)}</td>
                    <td>${escapeHTML(faculty.email || "-")}</td>
                    <td>${escapeHTML(faculty.department_name || "-")}</td>
                    <td>${escapeHTML(faculty.designation || "-")}</td>
                    <td>${escapeHTML(faculty.status || "Active")}</td>
                    <td>
                        <button onclick="editFaculty('${escapeHTML(faculty.faculty_id)}')">Edit</button>
                        <button onclick="deleteFaculty('${escapeHTML(faculty.faculty_id)}')">Delete</button>
                    </td>
                `;

                facultyList.appendChild(row);
            });
        }

        filterFaculty();
        updateDashboard();

    } catch (error) {
        console.error("Faculty loading error:", error);
    }
}



function filterFaculty() {
    const department = document.getElementById(
        "faculty-department-filter"
    )?.value || "";

    const status = document.getElementById(
        "faculty-status-filter"
    )?.value || "";

    const search = document.getElementById(
        "faculty-search"
    )?.value.toLowerCase() || "";

    document.querySelectorAll("#faculty-list tr").forEach(row => {
        const departmentMatch =
            !department || row.dataset.department === department;

        const statusMatch =
            !status || row.dataset.status === status;

        const searchMatch =
            row.textContent.toLowerCase().includes(search);

        row.style.display =
            departmentMatch && statusMatch && searchMatch ? "" : "none";
    });
}


// ---------------- SUBJECTS ----------------

async function loadSubjects() {
    try {
        const response = await fetch("/api/subjects");

        if (!response.ok) throw new Error("Unable to load subjects");

        const subjects = await response.json();

        const subjectList = document.getElementById("subject-list");

        if (subjectList) {
            subjectList.innerHTML = "";

            subjects.forEach(subject => {
                const row = document.createElement("tr");

                row.dataset.department = subject.department_id || "";
                row.dataset.semester = subject.semester || "";

                row.innerHTML = `
                    <td>${escapeHTML(subject.subject_code || subject.subject_id)}</td>
                    <td>${escapeHTML(subject.subject_name)}</td>
                    <td>${escapeHTML(subject.department_name || "-")}</td>
                    <td>${escapeHTML(subject.semester ?? "-")}</td>
                    <td>${escapeHTML(subject.credits ?? "-")}</td>
                    <td>${escapeHTML(subject.weekly_hours ?? 0)}</td>
                    <td></td>
                `;

                const actionsCell = row.querySelector("td:last-child");

                const editButton = document.createElement("button");
                editButton.textContent = "Edit";
                editButton.className = "btn";
                editButton.addEventListener("click", () => {
                    editSubject(subject.subject_id);
                });

                const deleteButton = document.createElement("button");
                deleteButton.textContent = "Delete";
                deleteButton.className = "btn";
                deleteButton.addEventListener("click", () => {
                    deleteSubject(subject.subject_id);
                });

                actionsCell.append(editButton, deleteButton);

                subjectList.appendChild(row);
            });
        }

        filterSubjects();
        updateDashboard();

    } catch (error) {
        console.error("Subject loading error:", error);
    }
}



// ---------------- COMMON HELPERS ----------------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (character) {
        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return characters[character];
    });
}


// ---------------- WORKLOAD CALCULATION ----------------

function calculateWorkload() {
    const inputs = document.querySelectorAll(".workload-input");
    let total = 0;

    inputs.forEach(input => {
        const value = Number(input.value);

        if (!Number.isNaN(value)) {
            total += value;
        }
    });

    const result = document.getElementById("total-workload");

    if (result) {
        result.textContent = total;
    }

    return total;
}


// ---------------- DASHBOARD COUNTS ----------------

function updateDashboard() {
    loadDashboardStats();
}

// ---------------- CLASSES ----------------

async function loadClasses() {
    try {
        const response = await fetch("/api/classes");

        if (!response.ok) {
            throw new Error("Unable to load classes");
        }

        const classes = await response.json();
        const classList = document.getElementById("class-list");

        if (!classList) return;

        classList.innerHTML = "";

        classes.forEach(item => {
            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${escapeHTML(item.department_name || "-")}</td>
                <td>${escapeHTML(item.programme)}</td>
                <td>${escapeHTML(item.semester)}</td>
                <td>${escapeHTML(item.section)}</td>
                <td>${escapeHTML(item.academic_year)}</td>
                <td>${escapeHTML(item.student_count)}</td>
                <td>
    <button onclick="editClass(${item.class_id})">Edit</button>
    <button onclick="deleteClass(${item.class_id})">Delete</button>
</td>
            `;

            classList.appendChild(row);
        });

    } catch (error) {
        console.error("Classes loading error:", error);
    }
}
async function deleteClass(classId) {
    if (!confirm("Are you sure you want to delete this class?")) {
        return;
    }

    try {
        const response = await fetch(`/api/classes/${classId}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);
        loadClasses();

    } catch (error) {
        alert("Error: " + error.message);
    }
}
async function editClass(classId) {
    const department_name = prompt("Enter Department Name:");
    const programme = prompt("Enter Programme:");
    const semester = prompt("Enter Semester:");
    const section = prompt("Enter Section:");
    const academic_year = prompt("Enter Academic Year:");
    const student_count = prompt("Enter Student Count:");

    if (!department_name || !programme || !semester ||
        !section || !academic_year || !student_count) {
        return;
    }

    try {
        const response = await fetch(`/api/classes/${classId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                department_name,
                programme,
                semester,
                section,
                academic_year,
                student_count
            })
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);
        loadClasses();

    } catch (error) {
        alert("Error: " + error.message);
    }
}
window.editClass = editClass;
window.deleteClass = deleteClass;
async function loadAllocationDropdowns() {
    try {
        const [facultyRes, subjectRes, classRes] = await Promise.all([
            fetch("/api/faculty"),
            fetch("/api/subjects"),
            fetch("/api/classes")
        ]);

        if (!facultyRes.ok || !subjectRes.ok || !classRes.ok) {
            throw new Error("Unable to load dropdown data");
        }

        const faculty = await facultyRes.json();
        const subjects = await subjectRes.json();
        const classes = await classRes.json();

        const facultySelect = document.getElementById("allocation-faculty");
        const subjectSelect = document.getElementById("allocation-subject");
        const classSelect = document.getElementById("allocation-class");

        if (facultySelect) {
            facultySelect.innerHTML = '<option value="">Select faculty</option>';

            faculty.forEach(item => {
                facultySelect.innerHTML += `
                    <option value="${escapeHTML(item.faculty_id)}">
                        ${escapeHTML(item.name)}
                    </option>`;
            });
        }

        if (subjectSelect) {
            subjectSelect.innerHTML = '<option value="">Select subject</option>';

            subjects.forEach(item => {
                subjectSelect.innerHTML += `
                    <option value="${escapeHTML(item.subject_id)}">
                        ${escapeHTML(item.subject_name)}
                    </option>`;
            });
        }

        if (classSelect) {
    classSelect.innerHTML = '<option value="">Select class</option>';

    classes.forEach(item => {
        classSelect.innerHTML += `
            <option value="${item.class_id}">
                Sem ${escapeHTML(item.semester)} - 
                ${escapeHTML(item.section)} - 
                ${escapeHTML(item.department_name)}
            </option>`;
    });
}
    } catch (error) {
        console.error("Allocation dropdown error:", error);
    }
}
async function loadAllocations() {
    try {
        const response = await fetch("/api/allocations");

        if (!response.ok) throw new Error("Unable to load allocations");

        const allocations = await response.json();
        const allocationList = document.getElementById("allocation-list");

        if (!allocationList) return;

        allocationList.innerHTML = "";

        allocations.forEach(item => {
            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${escapeHTML(item.faculty_name)}</td>
                <td>${escapeHTML(item.subject_name)}</td>
                <td>${escapeHTML(item.programme)} - ${escapeHTML(item.semester)}-${escapeHTML(item.section)}</td>
                <td>${escapeHTML(item.lecture_hours)}</td>
                <td>${escapeHTML(item.lab_hours)}</td>
                <td>${escapeHTML(item.total_hours)}</td>
               <td>
    <button onclick="editAllocation(${item.allocation_id})">Edit</button>
    <button onclick="deleteAllocation(${item.allocation_id})">Delete</button>
</td>
            `;

            allocationList.appendChild(row);
        });

    } catch (error) {
        console.error("Allocation loading error:", error);
    }
}
async function deleteAllocation(id) {
    if (!confirm("Are you sure you want to delete this allocation?")) {
        return;
    }

    try {
        const response = await fetch(`/api/allocations/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);
        loadAllocations();

    } catch (error) {
        alert("Error: " + error.message);
    }
}

window.deleteAllocation = deleteAllocation;
async function editAllocation(id) {
    const lectureHours = prompt("Enter new lecture hours:");
    if (lectureHours === null) return;

    const labHours = prompt("Enter new lab hours:");
    if (labHours === null) return;

    const academicYear = prompt("Enter academic year (e.g. 2026-27):");
    if (academicYear === null) return;

    try {
        const response = await fetch(`/api/allocations/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                lecture_hours: lectureHours,
                lab_hours: labHours,
                academic_year: academicYear
            })
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);
        loadAllocations();

    } catch (error) {
        alert("Error: " + error.message);
    }
}

window.editAllocation = editAllocation;
async function loadWorkload() {
    try {
        const response = await fetch("/api/workload");

        if (!response.ok) {
            throw new Error("Unable to load workload");
        }

        const workload = await response.json();
        const workloadList = document.getElementById("workload-list");

        if (!workloadList) return;

        workloadList.innerHTML = "";

        workload.forEach(item => {
            const status = item.total_hours > 20
                ? '<span class="tag warn">Over limit</span>'
                : '<span class="tag good">Within limit</span>';

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${escapeHTML(item.faculty_name)}</td>
                <td>${escapeHTML(item.department_name || "—")}</td>
                <td>${item.total_subjects}</td>
                <td>${item.lecture_hours}</td>
                <td>${item.lab_hours}</td>
                <td>${item.total_hours}</td>
                <td>${status}</td>
            `;

            workloadList.appendChild(row);
        });

    } catch (error) {
        console.error("Workload error:", error);
    }
}
async function loadTimetableDropdown() {
    try {
        const response = await fetch("/api/allocations");

        if (!response.ok) {
            throw new Error("Unable to load allocations");
        }

        const allocations = await response.json();

        const select = document.getElementById("timetable-allocation");

        if (!select) return;

        select.innerHTML = '<option value="">Select Allocation</option>';

        allocations.forEach(item => {
            const option = document.createElement("option");

            option.value = item.allocation_id;
            option.textContent =
                `${item.faculty_name} - ${item.subject_name} - ${item.programme} ${item.semester}-${item.section}`;

            select.appendChild(option);
        });

    } catch (error) {
        console.error("Timetable dropdown error:", error);
    }
}
async function loadTimetable() {
    try {
        const response = await fetch("/api/timetable");

        if (!response.ok) {
            throw new Error("Unable to load timetable");
        }

        const timetable = await response.json();
        const list = document.getElementById("timetable-list");

        if (!list) return;

        list.innerHTML = "";

        timetable.forEach(item => {
            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${escapeHTML(item.day_of_week)}</td>
                <td>${escapeHTML(item.start_time)} - ${escapeHTML(item.end_time)}</td>
                <td>${escapeHTML(item.faculty_name)}</td>
                <td>${escapeHTML(item.subject_name)}</td>
                <td>${escapeHTML(item.programme)} - ${escapeHTML(item.semester)}-${escapeHTML(item.section)}</td>
                <td>${escapeHTML(item.room || "—")}</td>
                <td>
    <button onclick="editTimetable(${item.timetable_id})">Edit</button>
    <button onclick="deleteTimetable(${item.timetable_id})">Delete</button>
</td>
            `;

            list.appendChild(row);
        });

    } catch (error) {
        console.error("Timetable error:", error);
    }
}
async function deleteTimetable(id) {
    if (!confirm("Are you sure you want to delete this timetable entry?")) {
        return;
    }

    try {
        const response = await fetch(`/api/timetable/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);
        loadTimetable();

    } catch (error) {
        alert("Error: " + error.message);
    }
}

window.deleteTimetable = deleteTimetable;
async function editTimetable(id) {
    const day = prompt("Enter day (Monday to Saturday):");
    if (day === null) return;

    const startTime = prompt("Enter start time (HH:MM):");
    if (startTime === null) return;

    const endTime = prompt("Enter end time (HH:MM):");
    if (endTime === null) return;

    const room = prompt("Enter room number:");
    if (room === null) return;

    if (startTime >= endTime) {
        alert("End time must be after start time.");
        return;
    }

    try {
        const response = await fetch(`/api/timetable/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                day_of_week: day,
                start_time: startTime,
                end_time: endTime,
                room: room
            })
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);
        loadTimetable();

    } catch (error) {
        alert("Error: " + error.message);
    }
}

window.editTimetable = editTimetable;
async function editFaculty(id) {
    try {
        const response = await fetch("/api/faculty");
        const facultyMembers = await response.json();

        const faculty = facultyMembers.find(
            member => member.faculty_id === id
        );

        if (!faculty) return alert("Faculty not found");

        const form = document.getElementById("faculty-details-form");

        form.elements["facultyId"].value = faculty.faculty_id;
        form.elements["name"].value = faculty.name;
        form.elements["email"].value = faculty.email || "";
        form.elements["phone"].value = faculty.phone || "";
        form.elements["department"].value = faculty.department_id || "";
        form.elements["designation"].value = faculty.designation || "";
        form.elements["joiningDate"].value = faculty.joining_date || "";
        form.elements["status"].value = faculty.status || "Active";

        editingFacultyId = faculty.faculty_id;

        form.scrollIntoView({ behavior: "smooth" });

    } catch (error) {
        alert("Unable to edit faculty");
    }
}

window.editFaculty = editFaculty;
async function deleteFaculty(id) {
    if (!confirm("Are you sure you want to delete this faculty?")) {
        return;
    }

    try {
        const response = await fetch(
            `/api/faculty/${encodeURIComponent(id)}`,
            { method: "DELETE" }
        );

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);
        await loadFaculty();

    } catch (error) {
        alert("Error: " + error.message);
    }
}

window.deleteFaculty = deleteFaculty;
const loginForm = document.getElementById("login-form");

if (loginForm) {
    loginForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const email = loginForm.elements["email"].value.trim();
        const password = loginForm.elements["password"].value;

        try {
            const response = await fetch("/api/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ email, password })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error);
            }

            alert("Login successful!");
            window.location.href = "index.html";

        } catch (error) {
            alert(error.message);
        }
    });
}
async function loadDashboardStats() {
    try {
        const response = await fetch("/api/dashboard-stats");

        if (!response.ok) {
            throw new Error("Unable to load dashboard statistics");
        }

        const stats = await response.json();

        document.getElementById("total-faculty").textContent = stats.total_faculty;
        document.getElementById("total-departments").textContent = stats.total_departments;
        document.getElementById("total-subjects").textContent = stats.total_subjects;

    } catch (error) {
        console.error("Dashboard error:", error);
    }
}
async function editSubject(id) {
    try {
        await loadDepartments();
        const response = await fetch("/api/subjects");

        if (!response.ok) throw new Error("Unable to load subjects");

        const subjects = await response.json();

        const subject = subjects.find(
            item => String(item.subject_id) === String(id)
        );

        if (!subject) throw new Error("Subject not found");

        const form = document.getElementById("subject-form");

        form.elements["subject_code"].value = subject.subject_code || subject.subject_id;
        form.elements["subject_name"].value = subject.subject_name;
        form.elements["department_id"].value = subject.department_id || "";
        form.elements["semester"].value = subject.semester || "";
        form.elements["credits"].value = subject.credits || "";
        form.elements["weekly_hours"].value = subject.weekly_hours || "";

        editingSubjectId = subject.subject_id;

        form.scrollIntoView({ behavior: "smooth" });

    } catch (error) {
        alert(error.message);
    }
}


async function deleteSubject(id) {
    if (!confirm("Are you sure you want to delete this subject?")) return;

    try {
        const response = await fetch(
            `/api/subjects/${encodeURIComponent(id)}`,
            { method: "DELETE" }
        );

        const result = await response.json();

        if (!response.ok) throw new Error(result.error);

        alert(result.message);

        await loadSubjects();

    } catch (error) {
        alert("Error: " + error.message);
    }
}

window.editSubject = editSubject;
window.deleteSubject = deleteSubject;

function populateDepartmentDropdown(elementId, departments, firstOption) {
    const dropdown = document.getElementById(elementId);

    if (!dropdown) return;

    const selectedValue = dropdown.value;

    dropdown.innerHTML = "";

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = firstOption;
    dropdown.appendChild(defaultOption);

    departments.forEach(dept => {
        const option = document.createElement("option");
        option.value = dept.department_id;
        option.textContent = dept.department_name;
        dropdown.appendChild(option);
    });

    dropdown.value = selectedValue;
}

// SETTINGS FORM

const settingsForm = document.getElementById("settings-form");

if (settingsForm) {

    // Load saved settings
    async function loadSettings() {
        try {
            const response = await fetch("/api/settings");

            if (!response.ok) {
                throw new Error("Unable to load settings");
            }

            const settings = await response.json();

            if (settings.id) {
                settingsForm.elements["college_name"].value = settings.college_name;
                settingsForm.elements["institution_code"].value = settings.institution_code;
                settingsForm.elements["admin_email"].value = settings.admin_email;
                settingsForm.elements["academic_year"].value = settings.academic_year;
                settingsForm.elements["weekly_workload_limit"].value = settings.weekly_workload_limit;
                settingsForm.elements["working_days"].value = settings.working_days;
            }

        } catch (error) {
            console.error("Settings error:", error);
        }
    }

    // Save settings
    settingsForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const formData = new FormData(settingsForm);

        const data = {
            college_name: formData.get("college_name"),
            institution_code: formData.get("institution_code"),
            admin_email: formData.get("admin_email"),
            academic_year: formData.get("academic_year"),
            weekly_workload_limit: formData.get("weekly_workload_limit"),
            working_days: formData.get("working_days")
        };

        try {
            const response = await fetch("/api/settings", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Unable to save settings");
            }

            alert(result.message);

        } catch (error) {
            alert("Error: " + error.message);
        }
    });

    loadSettings();
}

// WORKING TIME - LOAD FACULTY NAMES

async function loadWorkingTimeFaculty() {
    const facultySelect = document.getElementById("working-time-faculty");

    if (!facultySelect) return;

    try {
        const response = await fetch("/api/faculty");

        if (!response.ok) {
            throw new Error("Unable to load faculty");
        }

        const faculty = await response.json();

        facultySelect.innerHTML = '<option value="">Select Faculty</option>';

        faculty.forEach(item => {
            const option = new Option(item.name, item.faculty_id);
            facultySelect.add(option);
        });

    } catch (error) {
        console.error("Working time error:", error);
        facultySelect.innerHTML = '<option value="">Unable to load faculty</option>';
    }
}

document.addEventListener("DOMContentLoaded", function () {
    loadWorkingTimeFaculty();
});

// WORKING TIME - LOAD FACULTY TIMETABLE

const workingTimeSelect = document.getElementById("working-time-faculty");

if (workingTimeSelect) {
    workingTimeSelect.addEventListener("change", async function () {

        const facultyId = this.value;
        const timetableList = document.getElementById("working-time-list");

        if (!facultyId) {
            timetableList.innerHTML = `
                <tr>
                    <td colspan="6">Select your name to view your schedule</td>
                </tr>
            `;
            return;
        }

        try {
            const response = await fetch("/api/timetable");

            if (!response.ok) {
                throw new Error("Unable to load timetable");
            }

            const timetable = await response.json();

            const facultySchedule = timetable.filter(
                item => String(item.faculty_id) === String(facultyId)
            );

            timetableList.innerHTML = "";

            if (facultySchedule.length === 0) {
                timetableList.innerHTML = `
                    <tr>
                        <td colspan="6">No classes allocated yet</td>
                    </tr>
                `;
                return;
            }

            facultySchedule.forEach(item => {
                const row = document.createElement("tr");

                row.innerHTML = `
                    <td>${escapeHTML(item.day_of_week)}</td>
                    <td>${escapeHTML(item.start_time)}</td>
                    <td>${escapeHTML(item.end_time)}</td>
                    <td>${escapeHTML(item.subject_name)}</td>
                    <td>
                        ${escapeHTML(item.programme)}
                        - Sem ${escapeHTML(item.semester)}
                        - ${escapeHTML(item.section)}
                    </td>
                    <td>${escapeHTML(item.room || "-")}</td>
                `;

                timetableList.appendChild(row);
            });

        } catch (error) {
            console.error(error);
            alert("Unable to load faculty timetable");
        }
    });
}
loadDashboardStats();

// FACULTY REGISTRATION

const registerForm = document.getElementById("register-form");

if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(registerForm);

        const data = {
            faculty_id: formData.get("faculty_id").trim(),
            email: formData.get("email").trim(),
            password: formData.get("password"),
            confirm_password: formData.get("confirm_password")
        };

        try {
            const response = await fetch("/api/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (!response.ok) {
                alert(result.error);
                return;
            }

            alert(result.message);
            window.location.href = "login.html";

        } catch (error) {
            alert("Unable to register. Please try again.");
            console.error(error);
        }
    });
}
// LOAD DEPARTMENTS IN REGISTRATION FORM

const registerDepartment = document.getElementById("register-department");

if (registerDepartment) {
    async function loadRegisterDepartments() {
        try {
            const response = await fetch("/api/departments");

            if (!response.ok) {
                throw new Error("Unable to load departments");
            }

            const departments = await response.json();

            registerDepartment.innerHTML =
                '<option value="">Select Department</option>';

            departments.forEach(department => {
                const option = new Option(
                    department.department_name,
                    department.department_id
                );

                registerDepartment.add(option);
            });

        } catch (error) {
            console.error(error);
            registerDepartment.innerHTML =
                '<option value="">Unable to load departments</option>';
        }
    }

    loadRegisterDepartments();
}
// LOAD FACULTY IN LEAVE FORM

const leaveFaculty = document.getElementById("leave-faculty");

if (leaveFaculty) {
    async function loadLeaveFaculty() {
        try {
            const response = await fetch("/api/faculty");

            if (!response.ok) {
                throw new Error("Unable to load faculty");
            }

            const faculty = await response.json();

            leaveFaculty.innerHTML =
                '<option value="">Select Faculty</option>';

            faculty.forEach(item => {
                const option = new Option(
                    item.name,
                    item.faculty_id
                );

                leaveFaculty.add(option);
            });

        } catch (error) {
            console.error(error);
            leaveFaculty.innerHTML =
                '<option value="">Unable to load faculty</option>';
        }
    }

    loadLeaveFaculty();
}
// SUBMIT FACULTY LEAVE


// SUBMIT FACULTY LEAVE AND FIND SUBSTITUTE

const leaveForm = document.getElementById("leave-form");

if (leaveForm) {
    leaveForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(leaveForm);

        const data = {
            faculty_id: formData.get("faculty_id"),
            start_date: formData.get("start_date"),
            end_date: formData.get("end_date")
        };

        const results = document.getElementById("substitute-results");

        try {
            results.innerHTML = "<p>Finding substitute teachers...</p>";

            // Save leave details
            const leaveResponse = await fetch("/api/leaves", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const leaveResult = await leaveResponse.json();

            if (!leaveResponse.ok) {
                throw new Error(leaveResult.error);
            }

            // Find substitute teachers
            const response = await fetch(
                `/api/leaves/${leaveResult.leave_id}/suggestions`
            );

            const suggestions = await response.json();

            if (!response.ok) {
                throw new Error(suggestions.error);
            }

            if (suggestions.length === 0) {
                results.innerHTML =
                    "<p>No timetable classes found for this faculty during the leave period.</p>";
                return;
            }

            let html = `
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Day</th>
                                <th>Subject</th>
                                <th>Class</th>
                                <th>Time</th>
                                <th>Substitute Teacher</th>
                                <th>Current Hours</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            suggestions.forEach(item => {
                html += `
                    <tr>
                        <td>${item.date}</td>
                        <td>${item.day}</td>
                        <td>${item.subject}</td>
                        <td>${item.class}</td>
                        <td>${item.start_time} - ${item.end_time}</td>
                        <td>${item.substitute_name || item.message}</td>
                        <td>${item.workload_before_assignment !== undefined
                            ? item.workload_before_assignment + " hrs"
                            : "-"}</td>
                    </tr>
                `;
            });

            html += `
                        </tbody>
                    </table>
                </div>
            `;

            results.innerHTML = html;

            alert("Substitute recommendations generated!");

        } catch (error) {
            console.error(error);
            results.innerHTML =
                `<p class="muted">${error.message}</p>`;
            alert(error.message);
        }
    });
}
