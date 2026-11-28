# eProject — Give-AID NGO Platform

> Nền tảng Quản lý Quyên góp và Hoạt động Tổ chức Phi Chính phủ (NGO) xây dựng trên nền tảng Microservices hiện đại.

---

## 📚 Tài liệu dự án

* 🧭 **[Lộ trình phát triển (ROADMAP.md)](./ROADMAP.md)**: Ma trận tiến độ, các giai đoạn phát triển và kế hoạch hành động.
* 📋 **[Backlog dự án (BACKLOG.md)](./BACKLOG.md)**: Toàn bộ công việc còn lại theo mức ưu tiên, đối chiếu yêu cầu spec đề bài.
* 📜 **[Quy tắc làm việc (MASTER_RULE.md)](./MASTER_RULE.md)**: Quy tắc kỹ thuật, phân tầng kiến trúc và chuẩn mực thực hiện.
* 💻 **[Tài liệu Frontend (frontend/README.md)](./frontend/README.md)**: Cấu trúc Client Web React 19, hệ thống Routing & Component.

---

## 🏛️ Cấu trúc hệ thống

* **Frontend (`/frontend`)**: React 19 + TypeScript + Vite + Tailwind CSS v4 (Cổng mặc định: `5173`).
* **API Gateway (`/backend/Gateway/ApiGateway`)**: YARP Reverse Proxy (.NET 10, Cổng mặc định: `5169`).
* **Identity Service (`/backend/Services/Identity/Identity.Api`)**: Quản lý tài khoản, JWT, phân quyền (Cổng: `5131`).
* **Donation Service (`/backend/Services/Donation/Donation.Api`)**: Quản lý quyên góp và các danh mục từ thiện (Cổng: `5141`).
* **Content Service (`/backend/Services/Content/Content.Api`)**: Quản lý thông tin tổ chức NGO và chương trình (Cổng: `5151`).
* **Notification Service (`/backend/Services/Notification/Notification.Api`)**: Gửi email thông báo và biên lai (Cổng: `5121`).
* **Message Broker (`RabbitMQ`)**: Giao tiếp sự kiện bất đồng bộ (`5672` AMQP, `15672` Management UI).
* **Database (`/database`)**: Microsoft SQL Server (`IdentityDb`, `DonationDb`, `ContentDb`).

---

## 🚀 Chạy toàn bộ hệ thống chỉ với 1 câu lệnh

Yêu cầu máy đã cài **.NET 10 SDK**, **Node.js**, và **Docker Desktop** đang mở:

```powershell
# Khởi chạy toàn bộ (RabbitMQ + SQL Server nếu chưa có + 5 Backend Services + Frontend)
.\start.ps1

# Dừng toàn bộ hệ thống
.\stop.ps1
```

* **Frontend App**: http://localhost:5173
* **API Gateway**: http://localhost:5169
* **RabbitMQ UI**: http://localhost:15672 (`guest` / `guest`)
* **Tài khoản Admin mặc định**: `admin@eproject.com` / `Admin@123`

---

## 🧪 Kiểm thử, Health Checks & CI/CD

### Chạy Automated Tests
```powershell
# Backend Unit & Consumer Tests (xUnit + MassTransit InMemoryTestHarness)
dotnet test backend/eProject.slnx

# Frontend Lint, Type-check/Build & Tests (oxlint + Vitest)
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend test
```

### Health Checks (`/health`)
Toàn bộ 5 Backend Services đều hỗ trợ endpoint `GET /health` trả về `200 Healthy`:
* `http://localhost:5121/health` (`Notification.Api`)
* `http://localhost:5131/health` (`Identity.Api`)
* `http://localhost:5141/health` (`Donation.Api`)
* `http://localhost:5151/health` (`Content.Api`)
* `http://localhost:5169/health` (`ApiGateway`)

### GitHub Actions CI
Workflow tại `.github/workflows/ci.yml` tự động chạy build, lint và toàn bộ test cho Backend & Frontend mỗi khi push hoặc tạo Pull Request vào `main` / `develop`.
