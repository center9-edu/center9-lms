import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from './ui/button';
import { CourseCard } from './ui/course-card';
import { Alert, Badge, ProgressBar } from './ui/feedback';
import { Choice, SelectField, TextareaField, TextField } from './ui/field';
import { Tabs } from './ui/tabs';

const SWATCHES = ['navy', 'brand', 'brand-hover', 'sky', 'soft', 'amber', 'amber-dark', 'amber-light', 'ink', 'ink-2', 'muted', 'line', 'subtle', 'page', 'success', 'warning', 'error', 'info'];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-6">
      <h2 className="text-h2 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Development-only catalogue of the design system (route registered only when import.meta.env.DEV). */
export function UiKitPage() {
  const [showAlert, setShowAlert] = useState(true);
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
      <h1 className="text-display font-bold">Design system</h1>

      <Section title="Màu">
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {SWATCHES.map((name) => (
            <li key={name} className="flex flex-col gap-1 text-caption">
              <span className="h-12 rounded-lg border border-line" style={{ background: `var(--color-${name})` }} />
              {name}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Chữ">
        <p className="text-display font-bold">Display – Nâng cấp kỹ năng</p>
        <p className="text-h1 font-bold">Heading 1 – Bảng điều khiển</p>
        <p className="text-h2 font-semibold">Heading 2 – Khoá học của tôi</p>
        <p className="text-h3 font-semibold">Heading 3 – Lập trình Web</p>
        <p className="text-body-lg font-medium">Body lớn – 14 chương • 28 giờ</p>
        <p className="text-body">Body – Học qua dự án thực tế cùng giáo viên.</p>
        <p className="text-caption font-medium text-muted">Caption – Cập nhật lần cuối</p>
      </Section>

      <Section title="Nút">
        <div className="flex flex-wrap gap-3">
          <Button>Đăng ký</Button>
          <Button variant="secondary">Quay lại</Button>
          <Button variant="outline">Xem chương trình</Button>
          <Button variant="danger">Huỷ</Button>
          <Button disabled>Không khả dụng</Button>
        </div>
      </Section>

      <Section title="Form">
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Tìm kiếm" placeholder="Tìm khoá học..." />
          <TextField label="Tên đăng nhập" error="Tên đăng nhập không hợp lệ" defaultValue="abc" />
          <SelectField label="Danh mục" defaultValue="code">
            <option value="code">Lập trình</option>
            <option value="design">Thiết kế</option>
          </SelectField>
        </div>
        <TextareaField label="Ghi chú" placeholder="Nhập ghi chú..." />
        <div className="flex flex-wrap gap-6">
          <Choice label="Đã chọn" defaultChecked />
          <Choice label="Chưa chọn" />
          <Choice type="radio" name="r" label="Lựa chọn A" defaultChecked />
          <Choice type="radio" name="r" label="Lựa chọn B" />
          <Choice type="switch" label="Bật" defaultChecked />
        </div>
      </Section>

      <Section title="Điều hướng và phản hồi">
        <Tabs items={[{ label: 'Trang chủ', to: '/' }, { label: 'Đăng nhập', to: '/dang-nhap' }]} />
        <div className="flex flex-wrap gap-2">
          <Badge status="success">Hoàn thành</Badge>
          <Badge status="info">Đang học</Badge>
          <Badge status="warning">Sắp tới</Badge>
          <Badge status="error">Quá hạn</Badge>
        </div>
        <ProgressBar value={74} label="Tiến độ" />
        <Alert status="info">Có bài học mới được mở.</Alert>
        {showAlert && (
          <Alert status="success" onClose={() => setShowAlert(false)}>
            Nộp bài thành công!
          </Alert>
        )}
        <Alert status="error">Không kết nối được máy chủ.</Alert>
      </Section>

      <Section title="Thẻ khoá học">
        <CourseCard category="Lập trình" title="Lập trình Web cơ bản" subtitle="Bài 4/12" progress={64} action={<Button>Học tiếp →</Button>} />
      </Section>
    </main>
  );
}
