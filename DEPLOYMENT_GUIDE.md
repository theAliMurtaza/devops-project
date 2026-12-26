# Inventory API — Complete Exam & Cloud Deployment Guide (CSC418)

This repository contains all source code, automated tests, Docker configuration, CI/CD pipelines (GitHub Actions + Jenkins), and Ansible monitoring automation for **Q.1, Q.2, and Q.3**.

> **Submission Reminder**
> - Submit a single PDF named `<RegistrationNo>_FinalLab.pdf` with question-wise screenshots and your **GitHub repository link**.
> - **Never** include passwords, Jenkins initial admin passwords, GitHub tokens, AWS keys, or `.pem` files in screenshots.

---

## Project Structure

```text
inventory-api/
├── src/
│   ├── stock.js                 # Non-negative integer stock validation & calculation
│   ├── app.js                   # Express app: GET /health, POST /stock, GET /metrics
│   └── server.js                # Listens on port 3000
├── tests/
│   └── stock.test.js            # 2 Jest + Supertest automated tests (1 valid, 1 invalid)
├── Dockerfile                   # Node 20 Alpine image exposing port 3000
├── Jenkinsfile                  # Declarative pipeline: Install -> Test -> Build -> Deploy
├── .github/workflows/ci.yml     # GitHub Actions: tests & Docker build on push to main
└── ansible/
    ├── inventory.ini            # Inventory template for remote or local Ansible execution
    ├── monitoring.yml           # Installs & starts Prometheus + node_exporter as systemd services
    └── templates/
        ├── prometheus.yml.j2    # Scrapes inventory-api (3000) and node_exporter (9100)
        ├── alert_rules.yml.j2   # AppDown alert rule when inventory-api target is down
        ├── prometheus.service.j2
        └── node_exporter.service.j2
```

---

## Q.1 — Local Verification, Docker & GitHub

### 1. Run Automated Tests Locally (Q1.c)
Open PowerShell in `d:\inventory-api` and run:
```powershell
npm test
```
*Take screenshots of `src/app.js`, `src/stock.js`, `tests/stock.test.js`, and the passing `npm test` output.*

### 2. Build & Test Docker Container Locally (Q1.d)
Make sure **Docker Desktop** is running, then run in PowerShell:
```powershell
docker build -t inventory-api .
docker run -d --name inventory-api -p 3000:3000 inventory-api
```
Verify all endpoints (use `curl.exe` in Windows PowerShell):
```powershell
# Health check (HTTP 200)
curl.exe -i http://localhost:3000/health

# Valid stock calculation (HTTP 200 -> remainingStock: 65)
curl.exe -i -X POST http://localhost:3000/stock -H "Content-Type: application/json" -d '{\"quantity\": 100, \"sold\": 35}'

# Invalid stock calculation: sold > quantity (HTTP 400)
curl.exe -i -X POST http://localhost:3000/stock -H "Content-Type: application/json" -d '{\"quantity\": 20, \"sold\": 30}'
```
*Take screenshots of `Dockerfile`, `docker build`, `docker ps`, and the `curl.exe` (or Postman) responses.*

Stop and remove the local test container when done:
```powershell
docker rm -f inventory-api
```

### 3. Push to Your GitHub Repository (Q1.e)
1. Go to [GitHub](https://github.com/new) and create a new **Public** repository named `inventory-api` (leave it empty—do **not** initialize with README or `.gitignore`).
2. Run these commands in PowerShell inside `d:\inventory-api`:
```powershell
git init -b main
git add .
git commit -m "Initial commit: Inventory API, tests, Dockerfile, CI/CD, and Ansible"
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/inventory-api.git
git push -u origin main
```
*Take a screenshot of your GitHub repository page showing all pushed files.*

> **Tip for Q.3(b) Sequencing:** `GET /metrics` using `prom-client` is already included in `src/app.js`. If you want your Q.3(b) screenshots to show a fresh commit adding `/metrics` and redeploying via Jenkins, you can temporarily comment out the `/metrics` route for Q.1/Q.2, then uncomment it and push in Q.3(b).

---

## Q.2 — GitHub Actions, AWS EC2, Docker & Jenkins

### 1. Verify GitHub Actions Workflow (Q2.a)
1. Open your GitHub repository -> **Actions** tab.
2. Click the workflow run triggered by your push to `main`.
3. Confirm **Install Dependencies & Run Tests** passed first, followed by **Build Docker Image**.
*Take a screenshot of `.github/workflows/ci.yml` and the passing Actions workflow graph.*

### 2. Launch AWS EC2 Instance (Q2.b)
1. Sign in to **AWS Console** -> **EC2** -> **Launch instance**.
2. Configure the instance:
   - **Name:** `inventory-api-server`
   - **AMI:** **Ubuntu Server 24.04 LTS** (64-bit x86)
   - **Instance type:** `t3.small` (recommended for Jenkins + Docker + Prometheus). *If using Free Tier `t2.micro`/`t3.micro` (1 GB RAM), follow the Swap step below so Jenkins does not freeze.*
   - **Key pair:** Create a new `.pem` key pair (e.g., `inventory-lab-key.pem`) and save it safely.
   - **Storage:** `20 GiB` gp3.
   - **Network settings -> Firewall (Security Groups) -> Create security group** with these **Inbound Rules**:

| Type | Protocol | Port Range | Source | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| SSH | TCP | `22` | **My IP** | SSH access |
| Custom TCP | TCP | `3000` | **My IP** | Inventory API (Q2.b requirement) |
| Custom TCP | TCP | `8080` | **My IP** | Jenkins UI (Q2.b requirement) |
| Custom TCP | TCP | `9090` | **My IP** | Prometheus UI (for Q3) |

3. Click **Launch instance**, wait until status is **Running**, and copy the **Public IPv4 address**.
*Take a screenshot of the EC2 instance summary and the Security Group Inbound Rules.*

### 3. Connect via SSH & Install Docker, Node.js, and Jenkins (Q2.b)
From Windows PowerShell:
```powershell
ssh -i "C:\path\to\inventory-lab-key.pem" ubuntu@<EC2_PUBLIC_IP>
```

Once logged into the EC2 Ubuntu terminal, run these commands in order:

#### Step A: (Only if using 1 GB RAM `t2.micro`/`t3.micro`) Add 2 GB Swap
```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

#### Step B: Install Docker
```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg git
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io
sudo usermod -aG docker ubuntu
sudo systemctl enable --now docker
```

#### Step C: Install Node.js 20 (for `npm ci` and `npm test` in Jenkins)
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v && npm -v
```

#### Step D: Install Java 21 and Jenkins
```bash
sudo apt-get install -y fontconfig openjdk-21-jre
sudo mkdir -p /etc/apt/keyrings
sudo wget -O /etc/apt/keyrings/jenkins-keyring.asc https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key
echo "deb [signed-by=/etc/apt/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" | sudo tee /etc/apt/sources.list.d/jenkins.list > /dev/null
sudo apt-get update
sudo apt-get install -y jenkins
```

#### Step E: Grant Jenkins Permission to Run Docker
```bash
sudo usermod -aG docker jenkins
sudo systemctl enable --now jenkins
sudo systemctl restart jenkins
sudo systemctl status jenkins --no-pager
```
*(Log out and SSH back in once if you want `docker ps` without `sudo` as the `ubuntu` user.)*

#### Step F: Initial Jenkins Setup in Browser
1. Open `http://<EC2_PUBLIC_IP>:8080` in your browser.
2. On EC2, get the unlock password (**do NOT screenshot this password**):
   ```bash
   sudo cat /var/lib/jenkins/secrets/initialAdminPassword
   ```
3. Paste the password in the browser -> click **Install suggested plugins** -> create your admin user -> finish setup.

### 4. Create & Run the Jenkins Pipeline (Q2.c & Q2.d)
1. In Jenkins Dashboard, click **New Item**.
2. Name: `inventory-api-pipeline`, select **Pipeline**, click **OK**.
3. Scroll down to **Pipeline**:
   - **Definition:** `Pipeline script from SCM`
   - **SCM:** `Git`
   - **Repository URL:** `https://github.com/<YOUR_GITHUB_USERNAME>/inventory-api.git`
   - **Branch Specifier:** `*/main`
   - **Script Path:** `Jenkinsfile`
4. Click **Save**, then click **Build Now**.
5. Wait for all 4 stages (`Install Dependencies`, `Test`, `Build Docker Image`, `Deploy Container`) to succeed.
6. Verify the deployed endpoint in your browser or PowerShell:
   ```powershell
   curl.exe http://<EC2_PUBLIC_IP>:3000/health
   ```
   Expected response:
   ```json
   {"status":"ok","message":"Inventory API is running"}
   ```
*Take screenshots of `Jenkinsfile`, the green Jenkins Stage View / Console Output, and the `/health` response on `<EC2_PUBLIC_IP>:3000`.*

### 5. Demonstrate Failing Test Blocks Deployment, Then Fix (Q2.d)
1. Locally in `d:\inventory-api\tests\stock.test.js`, change `remainingStock: 65` to `remainingStock: 999`.
2. Commit and push:
   ```powershell
   git add tests/stock.test.js
   git commit -m "Test failure demo: break stock calculation assertion"
   git push origin main
   ```
3. **Check GitHub Actions:** `test` fails and `Build Docker Image` is **skipped** *(screenshot this for Q2.a/Q2.d!)*.
4. **Run Jenkins (`Build Now`):** `Test` stage fails and `Build Docker Image` + `Deploy Container` are **blocked/skipped** *(screenshot this!)*.
5. **Fix the test:** Change `remainingStock: 999` back to `remainingStock: 65`, commit, and push:
   ```powershell
   git add tests/stock.test.js
   git commit -m "Fix stock calculation test"
   git push origin main
   ```
6. Run **Build Now** in Jenkins again and confirm all 4 stages pass *(screenshot this!)*.

---

## Q.3 — Ansible, Prometheus, `node_exporter` & `AppDown` Alert

### 1. Run Ansible Playbook to Install Prometheus & `node_exporter` (Q3.a)
On your **EC2 instance via SSH**:
```bash
sudo apt-get update
sudo apt-get install -y ansible
git clone https://github.com/<YOUR_GITHUB_USERNAME>/inventory-api.git ~/inventory-api
cd ~/inventory-api
ansible-playbook -i localhost, -c local ansible/monitoring.yml
```
*(If you already cloned `~/inventory-api` earlier, run `cd ~/inventory-api && git pull` before `ansible-playbook`.)*

Verify both systemd services are active:
```bash
sudo systemctl status prometheus --no-pager
sudo systemctl status node_exporter --no-pager
```
*Take screenshots of `ansible/monitoring.yml`, the Ansible playbook recap (`failed=0`), and both `systemctl status` outputs.*

### 2. Verify `GET /metrics` Endpoint Deployed via Jenkins (Q3.b)
If you had commented out `/metrics`, uncomment it, commit, push, and click **Build Now** in Jenkins.
Verify the metrics endpoint from PowerShell or your browser:
```powershell
curl.exe http://<EC2_PUBLIC_IP>:3000/metrics
```
You should see Prometheus text metrics such as `process_cpu_user_seconds_total` and `nodejs_heap_size_total_bytes`.
*Take screenshots of the `/metrics` code in `src/app.js`, the Jenkins deploy run, and the `/metrics` output.*

### 3. Verify Both Targets Are UP in Prometheus (Q3.c)
1. Open `http://<EC2_PUBLIC_IP>:9090/targets` in your browser.
2. Confirm both targets are listed with state **`UP`** (green):
   - **`inventory-api`** (`http://localhost:3000/metrics`)
   - **`node_exporter`** (`http://localhost:9100/metrics`)
*Take screenshots of `prometheus.yml` (`/etc/prometheus/prometheus.yml`) and the Prometheus Targets page showing both targets UP.*

### 4. Stop Container & Verify `AppDown` Alert Fires (Q3.d)
1. On EC2 via SSH, stop the application container:
   ```bash
   docker stop inventory-api
   ```
2. Open `http://<EC2_PUBLIC_IP>:9090/alerts` in your browser and wait ~20–35 seconds (refresh page).
3. Observe **`AppDown`** move from `Inactive` -> `Pending` (yellow) -> **`Firing`** (red).
4. Also check `http://<EC2_PUBLIC_IP>:9090/targets` to see `inventory-api` marked **`DOWN`**.
*Take screenshots of `alert_rules.yml`, the `docker stop inventory-api` command, the `AppDown` alert in **Firing** state, and the `DOWN` target.*

### 5. Restart Container & Verify Recovery (Q3.e)
1. On EC2 via SSH, start the container again:
   ```bash
   docker start inventory-api
   ```
2. Wait ~15–30 seconds and refresh:
   - `http://<EC2_PUBLIC_IP>:9090/targets` -> `inventory-api` returns to **`UP`**.
   - `http://<EC2_PUBLIC_IP>:9090/alerts` -> `AppDown` returns to **`Inactive`** (cleared).
*Take screenshots of `docker start inventory-api`, Targets back to `UP`, and Alerts back to `Inactive`.*

---

## Final PDF Screenshot Checklist (`<RegistrationNo>_FinalLab.pdf`)

- [ ] **Header / Cover:** Student Name, Registration #, and clickable **GitHub Repository URL**
- [ ] **Q1(a)-(b):** Code for `src/app.js` and `src/stock.js` (`/health` and `/stock`)
- [ ] **Q1(c):** `tests/stock.test.js` and terminal screenshot of `npm test` passing
- [ ] **Q1(d):** `Dockerfile`, `docker build`, `docker run`, and `curl`/Postman tests for `/health` and `/stock` (valid + 400 invalid)
- [ ] **Q1(e):** GitHub repository page showing source, tests, `package.json`, `Dockerfile`
- [ ] **Q2(a):** `.github/workflows/ci.yml` + GitHub Actions passing run + failing run (Docker build skipped)
- [ ] **Q2(b):** AWS EC2 instance running + Security Group inbound rules (port 3000 & 8080 restricted to My IP) + Docker/Jenkins status
- [ ] **Q2(c):** `Jenkinsfile` + Jenkins pipeline configuration
- [ ] **Q2(d):** Successful pipeline + `http://<EC2_PUBLIC_IP>:3000/health` + failed pipeline blocking deploy + fixed green pipeline
- [ ] **Q3(a):** `ansible/monitoring.yml` + playbook run output + `systemctl status prometheus node_exporter`
- [ ] **Q3(b):** `/metrics` route with `prom-client` + Jenkins deploy + `http://<EC2_PUBLIC_IP>:3000/metrics` output
- [ ] **Q3(c):** `prometheus.yml` + Prometheus `/targets` showing both `inventory-api` and `node_exporter` **UP**
- [ ] **Q3(d):** `alert_rules.yml` (`AppDown`) + `docker stop inventory-api` + Prometheus `/alerts` showing `AppDown` **Firing**
- [ ] **Q3(e):** `docker start inventory-api` + `/targets` back to **UP** + `/alerts` showing `AppDown` **Inactive**

> **After Submission:** Terminate your AWS EC2 instance in AWS Console so you do not incur ongoing charges!
