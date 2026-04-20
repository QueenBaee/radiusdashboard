document.addEventListener('DOMContentLoaded', () => {
    const API_BASE_URL = '/api';

    // --- Overview Section ---
    const healthStatusEl = document.getElementById('health-status');
    const totalAuthsEl = document.getElementById('total-auths');
    const activeSessionsCountEl = document.getElementById('active-sessions-count');
    const totalUsersEl = document.getElementById('total-users');
    const authHourlyChartCtx = document.getElementById('authHourlyChart').getContext('2d');
    let authHourlyChart;

    async function fetchHealthStatus() {
        try {
            const response = await fetch(`${API_BASE_URL}/health`);
            const data = await response.json();
            healthStatusEl.textContent = data.status === 'ok' ? 'Online' : 'Offline';
            healthStatusEl.style.color = data.status === 'ok' ? 'green' : 'red';
        } catch (error) {
            console.error('Error fetching health status:', error);
            healthStatusEl.textContent = 'Error';
            healthStatusEl.style.color = 'red';
        }
    }

    async function fetchStats() {
        try {
            const response = await fetch(`${API_BASE_URL}/stats`);
            const data = await response.json();
            totalAuthsEl.textContent = data.totalAuthenticationsToday || 'N/A';
            activeSessionsCountEl.textContent = data.activeSessions || 'N/A';
            totalUsersEl.textContent = data.totalUsers || 'N/A';
        } catch (error) {
            console.error('Error fetching stats:', error);
            totalAuthsEl.textContent = 'Error';
            activeSessionsCountEl.textContent = 'Error';
            totalUsersEl.textContent = 'Error';
        }
    }

    async function fetchAuthHourly() {
        try {
            const response = await fetch(`${API_BASE_URL}/stats/auth-hourly`);
            const data = await response.json();

            const labels = data.map(item => `${item.hour}:00`);
            const counts = data.map(item => item.count);

            if (authHourlyChart) {
                authHourlyChart.destroy(); // Destroy previous chart instance if exists
            }

            authHourlyChart = new Chart(authHourlyChartCtx, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Authentications',
                        data: counts,
                        backgroundColor: 'rgba(52, 152, 219, 0.8)',
                        borderColor: 'rgba(52, 152, 219, 1)',
                        borderWidth: 1
                    }]
                },
                options: {
                    responsive: true,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'Number of Authentications'
                            }
                        },
                        x: {
                            title: {
                                display: true,
                                text: 'Hour of Day'
                            }
                        }
                    }
                }
            });
        } catch (error) {
            console.error('Error fetching hourly authentications:', error);
        }
    }

    // --- Sessions Section ---
    const sessionsTableBody = document.querySelector('#sessions-table tbody');

    async function fetchSessions() {
        try {
            const response = await fetch(`${API_BASE_URL}/sessions`);
            const sessions = await response.json();
            sessionsTableBody.innerHTML = ''; // Clear existing rows

            if (sessions.length === 0) {
                sessionsTableBody.innerHTML = '<tr><td colspan="5">No active sessions.</td></tr>';
                return;
            }

            sessions.forEach(session => {
                const row = sessionsTableBody.insertRow();
                row.insertCell().textContent = session.radacctid; // Assuming radacctid is the session ID
                row.insertCell().textContent = session.username;
                row.insertCell().textContent = session.nasipaddress;
                row.insertCell().textContent = new Date(session.acctstarttime).toLocaleString();
                const actionCell = row.insertCell();
                const disconnectBtn = document.createElement('button');
                disconnectBtn.textContent = 'Disconnect';
                disconnectBtn.classList.add('action-button');
                disconnectBtn.onclick = () => disconnectSession(session.radacctid);
                actionCell.appendChild(disconnectBtn);
            });
        } catch (error) {
            console.error('Error fetching sessions:', error);
            sessionsTableBody.innerHTML = '<tr><td colspan="5">Error loading sessions.</td></tr>';
        }
    }

    async function disconnectSession(sessionId) {
        if (!confirm(`Are you sure you want to disconnect session ID: ${sessionId}?`)) {
            return;
        }
        try {
            const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}`, {
                method: 'DELETE'
            });
            if (response.ok) {
                alert(`Session ${sessionId} disconnected successfully.`);
                fetchSessions(); // Refresh sessions list
            } else {
                const errorData = await response.json();
                alert(`Failed to disconnect session: ${errorData.message || response.statusText}`);
            }
        } catch (error) {
            console.error('Error disconnecting session:', error);
            alert('An error occurred while trying to disconnect the session.');
        }
    }

    // --- Users Section ---
    const usersTableBody = document.querySelector('#users-table tbody');

    async function fetchUsers() {
        try {
            const response = await fetch(`${API_BASE_URL}/users`);
            const users = await response.json();
            usersTableBody.innerHTML = ''; // Clear existing rows

            if (users.length === 0) {
                usersTableBody.innerHTML = '<tr><td colspan="3">No users found.</td></tr>';
                return;
            }

            users.forEach(user => {
                const row = usersTableBody.insertRow();
                row.insertCell().textContent = user.username;
                row.insertCell().textContent = user.groupname || 'N/A'; // Assuming a groupname field
                row.insertCell().textContent = user.creationdate ? new Date(user.creationdate).toLocaleDateString() : 'N/A'; // Assuming creationdate
            });
        } catch (error) {
            console.error('Error fetching users:', error);
            usersTableBody.innerHTML = '<tr><td colspan="3">Error loading users.</td></tr>';
        }
    }

    // --- Logs Section ---
    const logsTableBody = document.querySelector('#logs-table tbody');

    async function fetchLogs() {
        try {
            const response = await fetch(`${API_BASE_URL}/logs`);
            const logs = await response.json();
            logsTableBody.innerHTML = ''; // Clear existing rows

            if (logs.length === 0) {
                logsTableBody.innerHTML = '<tr><td colspan="3">No authentication logs found.</td></tr>';
                return;
            }

            logs.forEach(log => {
                const row = logsTableBody.insertRow();
                row.insertCell().textContent = new Date(log.authdate).toLocaleString(); // Assuming authdate
                row.insertCell().textContent = log.username;
                row.insertCell().textContent = log.reply || log.authresult; // Assuming reply or authresult
            });
        } catch (error) {
            console.error('Error fetching logs:', error);
            logsTableBody.innerHTML = '<tr><td colspan="3">Error loading logs.</td></tr>';
        }
    }

    // Initial data load
    fetchHealthStatus();
    fetchStats();
    fetchAuthHourly();
    fetchSessions();
    fetchUsers();
    fetchLogs();

    // Refresh data periodically (optional)
    setInterval(() => {
        fetchHealthStatus();
        fetchStats();
        fetchAuthHourly();
        fetchSessions();
        // fetchUsers(); // Users might not change as frequently
        // fetchLogs(); // Logs can be very frequent, consider pagination or specific refresh
    }, 30000); // Refresh every 30 seconds
});