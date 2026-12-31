export const permissions = {
  visits: "创建及更新美容",
  profiles: "编辑狗狗和联系人",
  billing: "收款与登记推荐",
  reports: "发布报告和通知",
};
export type Permission = keyof typeof permissions;
export type Member = {
  id: string;
  name: string;
  login: string;
  permissions: Permission[];
  rate: number;
  active: boolean;
  revision: string;
};
export const owner: Member = {
  id: "owner",
  name: "店主",
  login: "owner",
  permissions: Object.keys(permissions) as Permission[],
  rate: 0,
  active: true,
  revision: "owner",
};
