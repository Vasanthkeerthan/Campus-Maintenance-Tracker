"use strict";

const byId = id => document.getElementById(id);
const statusNames = { open: "Open", in_progress: "In Progress", resolved: "Resolved" };
const statuses = Object.keys(statusNames);
const colors = ["#ed3659", "#f59117", "#10b981"];
const pageSize = 10;
const search = byId("searchInput");
const filter = byId("statusFilter");
const modal = byId("requestModal");
const form = byId("requestForm");
const confirmation = byId("confirmation");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let requests = [];
let filtered = [];
let page = 1;
let loaded = false;
let busy = false;
let pendingChange;
let chart;
let toastTimer;

function showToast(message, type = "success") {
    const toast = byId("toast");
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.className = "show " + type;
    toastTimer = setTimeout(() => toast.className = "", 4500);
}

async function api(path, method = "GET", body) {
    const response = await fetch(path, body ? {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    } : { cache: "no-store" });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
        throw new Error(data?.error || "Request failed (HTTP " + response.status + "). Please retry.");
    }
    return data;
}

function setBusy(value) {
    busy = value;
    byId("refreshBtn").disabled = busy;
    byId("newRequestBtn").disabled = busy;
    document.querySelectorAll(".status-select").forEach(select => select.disabled = busy);
}

async function loadRequests() {
    if (busy) return;
    setBusy(true);
    byId("recordCount").textContent = "Loading requests...";
    try {
        const records = await api("/requests");
        requests = records.sort((a, b) => b.request_id - a.request_id);
        if (loaded) showToast("Dashboard refreshed");
        loaded = true;
        updateDashboard();
    } catch (error) {
        showToast(error.message, "error");
        if (loaded) renderPage();
        else byId("recordCount").textContent = "Unable to load requests. Try Refresh.";
    } finally {
        setBusy(false);
    }
}

// Dashboard totals always describe the entire campus, independent of table filters.
function animateCount(element, value) {
    cancelAnimationFrame(element.frame);
    const start = Number(element.textContent) || 0;
    const time = performance.now();
    function tick(now) {
        const fraction = Math.min(1, Math.max(0, now - time) / 450);
        element.textContent = Math.round(start + (value - start) * (1 - (1 - fraction) ** 3));
        if (fraction < 1) element.frame = requestAnimationFrame(tick);
    }
    if (reducedMotion.matches || start === value) element.textContent = value;
    else element.frame = requestAnimationFrame(tick);
}

statuses.forEach((status, index) => {
    const button = document.createElement("button");
    button.dataset.status = status;
    button.style.setProperty("--dot", colors[index]);
    button.append(statusNames[status], document.createElement("strong"));
    byId("legend").append(button);
});

function updateDashboard() {
    const total = requests.length;
    const counts = statuses.map(status => requests.filter(item => item.status === status).length);
    const [open, progress, resolved] = counts;
    const values = [total, ...counts];
    document.querySelectorAll(".card strong").forEach((el, i) => animateCount(el, values[i]));
    document.querySelectorAll("#legend strong").forEach((el, i) => el.textContent = counts[i]);

    const rate = total ? Number((100 * resolved / total).toFixed(1)) : 0;
    byId("resolutionRate").textContent = rate + "%";
    byId("progressFill").style.width = rate + "%";
    byId("summary").textContent = resolved + " resolved  /  " + (total - resolved) + " pending";
    byId("insight").textContent = !total ? "Create your first request to start tracking repairs."
        : open ? open + " open " + (open === 1 ? "request needs" : "requests need") + " attention."
        : progress ? "All pending repairs are in progress." : "All requests have been resolved.";
    byId("chartTotal").textContent = total;
    applyFilters();
    drawChart(counts, total);
}

function drawChart(counts, total) {
    const canvas = byId("chart");
    canvas.hidden = !total || !window.Chart;
    if (canvas.hidden) return;
    try {
        if (chart) {
            chart.data.datasets[0].data = counts;
            chart.update();
            return;
        }
        chart = new Chart(canvas, {
            type: "doughnut",
            data: {
                labels: Object.values(statusNames),
                datasets: [{ data: counts, backgroundColor: colors, borderWidth: 0, spacing: 2 }]
            },
            options: {
                cutout: "74%",
                animation: reducedMotion.matches ? false : { duration: 550 },
                onClick(event, hits) {
                    if (hits.length) selectStatus(statuses[hits[0].index]);
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: context => context.label + ": " + context.raw + " (" +
                                (100 * context.raw / requests.length).toFixed(1) + "%)"
                        }
                    }
                }
            }
        });
    } catch (error) {
        canvas.hidden = true;
        console.warn("Chart unavailable", error);
    }
}

const formatId = id => "#REQ-" + String(id).padStart(3, "0");

function selectStatus(status) {
    filter.value = status;
    applyFilters();
}

function applyFilters() {
    const term = search.value.trim().toLowerCase();
    filtered = requests.filter(item =>
        (filter.value === "all" || item.status === filter.value) &&
        [formatId(item.request_id), item.location, item.description]
            .some(value => value.toLowerCase().includes(term))
    );
    document.querySelectorAll("[data-status]").forEach(button =>
        button.setAttribute("aria-pressed", button.dataset.status === filter.value)
    );
    byId("clear").disabled = !search.value && filter.value === "all";
    page = 1;
    if (loaded) renderPage();
}

function renderPage() {
    const table = byId("requestTable");
    table.replaceChildren();
    const start = (page - 1) * pageSize;
    const end = Math.min(start + pageSize, filtered.length);
    for (const item of filtered.slice(start, end)) {
        const row = table.insertRow();
        const id = formatId(item.request_id);
        row.insertCell().textContent = id;
        row.insertCell().textContent = item.location;
        row.insertCell().textContent = item.description;
        const badge = document.createElement("span");
        badge.className = "badge " + item.status;
        badge.textContent = statusNames[item.status];
        row.insertCell().append(badge);

        const select = document.createElement("select");
        select.className = "status-select";
        select.setAttribute("aria-label", "Update status of " + id);
        statuses.forEach(status => select.add(new Option(statusNames[status], status)));
        select.value = item.status;
        select.disabled = busy;
        select.onchange = () => {
            const status = select.value;
            select.value = item.status;
            if (busy || status === item.status) return;
            pendingChange = { item, status };
            byId("changeDetails").textContent = id + "  /  " + statusNames[item.status] +
                " → " + statusNames[status];
            confirmation.showModal();
        };
        row.insertCell().append(select);
    }
    byId("emptyState").hidden = !!filtered.length;
    byId("emptyState").querySelector("p").textContent = requests.length
        ? "No matches. Try clearing your filters." : "No maintenance requests yet.";
    byId("recordCount").textContent = (end ? start + 1 + "–" + end : "0") +
        " of " + filtered.length + " requests";
    byId("pages").hidden = filtered.length <= pageSize;
    byId("page").textContent = page + " / " + Math.ceil(filtered.length / pageSize);
    byId("prev").disabled = page === 1;
    byId("next").disabled = end >= filtered.length;
}

byId("prev").onclick = () => { page--; renderPage(); };
byId("next").onclick = () => { page++; renderPage(); };
byId("refreshBtn").onclick = loadRequests;
search.oninput = filter.onchange = applyFilters;
byId("clear").onclick = () => {
    search.value = "";
    selectStatus("all");
};
document.querySelectorAll("[data-status]").forEach(button => {
    button.onclick = () => selectStatus(button.dataset.status);
});

byId("keep").onclick = () => confirmation.close();
byId("confirm").onclick = async () => {
    if (busy || !confirmation.open) return;
    const { item, status } = pendingChange;
    setBusy(true);
    byId("confirm").textContent = "Updating...";
    byId("confirm").disabled = byId("keep").disabled = true;
    try {
        const data = await api("/requests/" + item.request_id + "/status", "PATCH", { status });
        item.status = data.status;
        updateDashboard();
        showToast("Request status updated");
    } catch (error) {
        showToast(error.message, "error");
    } finally {
        confirmation.close();
        byId("confirm").textContent = "Confirm";
        byId("confirm").disabled = byId("keep").disabled = false;
        setBusy(false);
    }
};

modal.oncancel = confirmation.oncancel = event => {
    if (busy) event.preventDefault();
};
byId("cancelBtn").onclick = byId("closeModal").onclick = () => modal.close();
byId("newRequestBtn").onclick = () => {
    form.reset();
    byId("formError").textContent = "";
    byId("characterCount").textContent = "0 / 255";
    modal.showModal();
    byId("location").focus();
};
byId("description").oninput = event => {
    byId("characterCount").textContent = event.target.value.length + " / 255";
};

form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    const errorBox = byId("formError");
    errorBox.textContent = "";
    const body = {};
    for (const name of ["location", "description"]) {
        const field = byId(name);
        if (!field.value.trim() || field.value.length > field.maxLength) {
            errorBox.textContent = "Enter a " + name + " of 1 to " + field.maxLength + " characters.";
            field.focus();
            return;
        }
        body[name] = field.value.trim();
    }

    setBusy(true);
    const submit = byId("submitBtn");
    submit.lastChild.textContent = " Submitting...";
    modal.querySelectorAll("button,input,textarea").forEach(el => el.disabled = true);
    try {
        const item = await api("/requests", "POST", body);
        requests.unshift(item);
        modal.close();
        search.value = "";
        filter.value = "all";
        updateDashboard();
        showToast(formatId(item.request_id) + " created");
    } catch (error) {
        errorBox.textContent = error.message;
    } finally {
        modal.querySelectorAll("button,input,textarea").forEach(el => el.disabled = false);
        submit.lastChild.textContent = " Submit Request";
        setBusy(false);
    }
};

const timeZone = "Asia/Kolkata";
function updateClock() {
    byId("liveClock").textContent = new Date().toLocaleString("en-IN", {
        timeZone, dateStyle: "medium", timeStyle: "medium"
    }) + " IST";
}

function csvValue(value) {
    let text = String(value ?? "");
    if (/^\s*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
}

byId("exportBtn").onclick = () => {
    if (!filtered.length) return showToast("No records to export", "warning");
    const rows = [["Request ID", "Location", "Description", "Status"]];
    filtered.forEach(item => rows.push([
        formatId(item.request_id), item.location, item.description, statusNames[item.status]
    ]));
    const csv = rows.map(row => row.map(csvValue).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "Campus_Maintenance_" + new Date().toLocaleDateString("sv-SE", { timeZone }) + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    showToast("CSV export started");
};

const toggle = byId("themeToggle");
function applyTheme(dark) {
    document.body.classList.toggle("dark", dark);
    toggle.setAttribute("aria-pressed", dark);
    toggle.textContent = dark ? "☀" : "☾";
}

applyTheme(false);
try {
    applyTheme(localStorage.getItem("theme") === "dark");
} catch { /* Storage may be blocked in private browsing. */ }

toggle.onclick = () => {
    const dark = !document.body.classList.contains("dark");
    applyTheme(dark);
    try {
        localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
        showToast("Theme changed for this page only", "warning");
    }
};

updateClock();
setInterval(updateClock, 1000);
applyFilters();
byId("chartLibrary").onload = () => {
    if (loaded && !chart) updateDashboard();
};
loadRequests();
