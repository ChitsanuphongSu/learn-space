# 🟢 LearnSpace - Application Specification

## 1. ข้อมูลทั่วไป (Overview)
- **ชื่อแอปพลิเคชัน:** LearnSpace
- **แนวคิดหลัก:** "Interactive Study Workspace" พื้นที่การเรียนรู้ส่วนตัวที่ใช้ AI (Google AI Studio) เปลี่ยนเอกสารการเรียนที่น่าเบื่อ (มคอ./Syllabus, สไลด์, รูปถ่ายเลกเชอร์) ให้กลายเป็นเครื่องมือจัดการเวลาและสื่อการเรียนรู้แบบโต้ตอบได้ (Generative UI)
- **กลุ่มเป้าหมาย:** นักศึกษามหาวิทยาลัยทุกคน

## 2. โฟลว์การใช้งานและฟีเจอร์หลัก (Core Features & User Flow)

### 2.1 หน้า Welcome & Dashboard (Workspace)
- **UX Concept:** คล้าย NotebookLM ผู้ใช้จะเห็นรายวิชาทั้งหมดที่ตัวเองเพิ่มไว้เป็น Card กราฟิกสะอาดตา
- **Action:** ปุ่ม "ดรอปไฟล์ หรือคลิกเพื่อเพิ่มรายวิชาใหม่"

### 2.2 ระบบเพิ่มรายวิชา (Input Phase)
เป็นระบบ 2 ขั้นตอน (2-Step Wizard):
- **Step 1: Syllabus Upload (ระบบจัดการโครงสร้างวิชา)**
  - ให้ผู้ใช้อัปโหลดไฟล์ Course Syllabus / มคอ. (PDF)
  - *หากไม่มี สามารถกด Skip เพื่อใส่แค่ชื่อวิชาและข้ามไปก่อนได้*
- **Step 2: Study Material Upload (ระบบจัดการเนื้อหา)**
  - ให้ผู้ใช้อัปโหลดเอกสารการเรียน เช่น ไฟล์ PDF (สไลด์, ชีทสรุป) หรือ ไฟล์รูปภาพ (ถ่ายจากกระดาน/โปรเจกเตอร์)

### 2.3 หน้า Dashboard ประจำวิชา (Output & Generative UI)
เมื่อ AI ประมวลผลเสร็จ จะสร้าง UI Widget โต้ตอบได้ ดังนี้:
- **ฟีเจอร์จาก Syllabus Sync (Core):**
  - **Timeline & Deadline Tracker:** กราฟิกไทม์ไลน์แสดงหัวข้อที่ต้องเรียนแต่ละสัปดาห์ พร้อมแจ้งเตือนวันสอบ/ส่งงาน
  - **Task Checklist:** To-do list งานที่ต้องทำ (เช่น รายงานกลุ่ม, การบ้าน) ที่ดึงมาจาก มคอ. ให้กดติ๊กถูกได้
  - **Grade Simulator:** Widget สไลเดอร์จำลองเกรด (เช่น ปรับคะแนนมิดเทอมเพื่อดูว่าไฟนอลต้องทำเท่าไหร่ถึงจะได้ A)
- **ฟีเจอร์จาก Study Material (Sub):**
  - **Sheet-to-Play (Interactive Practice):** แปลงเนื้อหาเป็น Flashcard (พลิกหน้า-หลังได้) และ Mini-Quiz (เลือกตอบพร้อมเฉลย)
  - **Concept Canvas (Visual Learning):** แปลงเนื้อหาที่ซับซ้อนให้อยู่ในรูป Mind Map หรือ Flowchart ที่กดขยายดูรายละเอียดได้

## 3. การออกแบบ UI/UX (Design System)
- **Theme & Vibe:** สะอาด (Clean), มินิมอล (Minimalist), และลดความเครียด (Stress-free)
- **Color Palette:**
  - **Primary Color:** สีเขียวพาสเทล (Pastel Green) เช่น `#A7F3D0` หรือ `#86EFAC` ให้ความรู้สึกสบายตาและโฟกัส
  - **Background:** สีขาว (White) `#FFFFFF` สำหรับ Light Mode หรือ สีดำหม่น (Deep Black/Dark Gray) `#121212` สำหรับ Dark Mode เพื่อถนอมสายตา
  - **Accent Color:** สีเขียวเข้ม (Forest Green) สำหรับปุ่ม Call-to-Action หรือจุดที่ต้องการเน้น
- **Typography:** ฟอนต์ตระกูล Sans-serif ที่อ่านง่ายทั้งภาษาไทยและอังกฤษ (เช่น Noto Sans Thai, Prompt หรือ Inter)
- **Generative UI:** การแสดงผลจาก AI จะไม่มาเป็น Text ยาวๆ แต่จะถูกปั้นเป็น "การ์ด (Cards)" หรือ "วิดเจ็ต (Widgets)" ที่มีขอบโค้งมน ดูเป็นมิตรและน่าคลิก

## 4. Tech Stack (เทคโนโลยีที่แนะนำ)
โครงสร้างนี้ออกแบบมาเพื่อให้ดึงศักยภาพของ Google AI Studio (Gemini) ออกมาได้ดีที่สุด:
- **Frontend (UI & โครงสร้างเว็บ):** Next.js (React) + Tailwind CSS (จัดการธีมสีเขียวมินิมอล) + Framer Motion (สำหรับแอนิเมชันตอนเปิดการ์ดหรือโหลดข้อมูล)
- **Backend & API:** Next.js API Routes (Serverless) เพื่อใช้เป็นตัวกลางในการคุยกับ AI ป้องกัน API Key หลุด
- **AI Engine:** Google AI Studio (Gemini 1.5 Pro/Flash)
  - รองรับ Multimodal (รับได้ทั้ง Text, PDF, และ Image)
  - บังคับ Output ออกมาเป็น `application/json` (Structured Output) เพื่อให้ Frontend นำไปปั้นเป็น Widget (Generative UI) ได้ทันที
- **Database:** Firebase Firestore หรือ Supabase สำหรับเก็บข้อมูลรายวิชา, ไฟล์เอกสาร, และสถานะการทำ Checklist ของผู้ใช้