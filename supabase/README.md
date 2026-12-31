# Grooming feature setup

1. Create a Supabase project.
2. Run `supabase/grooming.sql` in the Supabase SQL editor.
3. Create a private Storage bucket:
   - default bucket name: `grooming-photos`
   - or set `SUPABASE_GROOMING_BUCKET` to another bucket name.
4. Add environment variables to Vercel/local `.env.local`:

```bash
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
SUPABASE_GROOMING_BUCKET="grooming-photos"

GROOMING_ADMIN_PASSWORD="choose-a-strong-password"
GROOMING_SESSION_SECRET="generate-a-long-random-secret"

# Optional Square integration
SQUARE_ACCESS_TOKEN="your-square-personal-access-token"
SQUARE_ENVIRONMENT="production"
SQUARE_VERSION="2026-09-16"
SQUARE_DEROI_ATTRIBUTE_KEY="deroi_grooming_profile"
NEXT_PUBLIC_SITE_URL="https://deroiwestie.com"
```

The browser never receives `SUPABASE_SERVICE_ROLE_KEY` or `SQUARE_ACCESS_TOKEN`.
The first version sends the customer live link manually through WeChat/SMS.

## 美容师工作台升级

本地验证使用模拟数据。正式门店启用前，先在独立测试库验证迁移、权限、金额和通知。不要把生产令牌放入演示环境。

### 数据与访问

1. 备份现有数据库和私有存储，保留当前应用版本。已有站点无需重建基础表。新库先运行 [基础脚本](./grooming.sql)。确认 grooming-photos 桶为私有，允许存储照片和 PDF。
2. 检查未取消的重复预约。已取消的历史记录不占用预约名额。以下查询有结果时先人工核对，保留真实的历史服务，不要按预约编号批量删除。不同狗狗共用预约是正常情况。

```sql
select square_booking_id, dog_id, count(*)
from public.grooming_sessions
where square_booking_id is not null and status <> 'cancelled'
group by square_booking_id, dog_id
having count(*) > 1;
```

3. 运行 [增量迁移](./grooming-operations.sql)。若唯一索引创建失败，整笔迁移回滚。迁移不向 Square 写入、不发送通知、不批量生成历史账单。历史完成记录没有已发布版本时需要店主审核发布，原有实时记录仍可查看。
4. 先轮换 GROOMING_ADMIN_PASSWORD 与 GROOMING_SESSION_SECRET。原共用密码不能继续作为店主密码。店主账号为 owner，登录时也可留空。首次升级需要重新登录。进入「经营管理 → 员工」创建独立账号、设置提成率和权限。历史记录先由店主打开，在「安排美容师」分配人员。修改账号会使该员工的旧会话失效。
5. 测试员工访问本人和他人服务、停用账号、合单分次付款、推荐补记、退款和跨期结算。确认历史服务数量、已发布报告及余额后再切换环境。发现问题时关闭外发，暂停写入，保留新账务并核对后回退应用，不要直接删表还原。

### 通知接入

默认关闭外发。GROOMING_SEND_ENABLED 不设为 true 时只可人工联系和发布链接。以下为接入约定，尚未配置实际运营商或调度。

- NEXT_PUBLIC_SITE_URL 需为门店实际 HTTPS 域名。配置 GROOMING_GATEWAY_URL、GROOMING_GATEWAY_KEY 和单独生成的 GROOMING_CALLBACK_KEY。密钥仅保存在服务端。邮件复用 SMTP_HOST、SMTP_PORT、SMTP_USER、SMTP_PASS，GROOMING_CONTACT 用于邮件落款和联系方式。
- 通知网关需接受 HTTPS POST、Bearer 认证和 Idempotency-Key。请求体含 id、group、kind、to、text、callback。kind 为 pickup、change、call、follow 或 reportSMS。网关需实现双向短信、电话语音和按键、去重、发送许可、退订、允许联系时段、商家及退订信息。网关 2xx 表示已经接受请求，不能作为客人确认依据。
- 通过受信任的服务端定时器每分钟 POST 到 /api/grooming/notifications，使用 Authorization Bearer 和 GROOMING_CALLBACK_KEY，JSON 请求体为 {"action":"dispatch"}。不要在浏览器暴露密钥。每次最多认领 10 条到期任务。没有调度器时队列不会自行发出。
- 网关应验证运营商签名后，将回复通过上述带认证的地址提交。请求体为 {"phone":"+16045550123","answer":"1"}。语音按键应同时提交 group。客人点击链接后必须手动确认，单纯预览不会取消电话。
- 目前首次短信发出 10 分钟后才触发已获许可的电话。电话提交后暂按 2 分钟无确认补发短信，尚需与实际运营商的未接听和送达回执联调。先用门店自有测试号码及邮箱检查改时、确认、取消、重复事件和失败恢复，再决定是否启用。未完成许可、退订和外发验证前保持开关关闭。

### 实施边界

- 当前版本使用单门店 grooming_ledger 数据行保存版本化账本，条件更新防止并发写入覆盖。收费、推荐、分摊和结算保存在该行的不同集合中。上线前应压测并发量与历史规模，按需要拆分流水表。结算只标记支付状态，不执行转账。店主本人默认不计提成，员工以记账时费率为准。
- 推荐资格用同一主人首次完成服务的温哥华本地日期归组。历史数据缺失、跨日服务和重复主人需人工复核。当前手工收款支持现金及转账等组合，退款针对已结清账单。Square 实收对账保留为后续接入。
- 预约同步只使用明确身份、狗名、日期和时间匹配。姓名搜索最多扫描前 1000 条 Square 资料，可用电话、邮箱或 #ID 精确查找。姓名写回由店主在档案中预览确认。尚未读取独立的 Square 狗名自定义字段。
- 测试命令为 node --test tests/*.test.mjs、npm run lint 和 npm run build。运行 npm run dev 后从 /zh/grooming/staff 或 /en/grooming/staff 进入。日常开发请使用测试库和 Square sandbox。
