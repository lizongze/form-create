/**
 * 存储契约 → 渲染参数的纯函数（D7）。
 *
 * - `conf`：form-create option 的 JSON 字符串（或对象）→ option 对象；
 * - `fields`：每个顶层 rule 一个 JSON 字符串（或对象数组）→ 规则数组。
 *
 * 解码失败时**不抛错**：conf 退化为 `{}`，fields 中非法项跳过并保留其余项（与后端
 * `FormRuleCodec.parseStringList` 的容错口径一致），避免一条脏数据让整页渲染失败。
 */
import { decodeConf, decodeFields } from '../antd/conf';

export interface RuntimeProps {
  option: Record<string, any>;
  rule: any[];
  invalidCount: number;
}

export function buildRuntimeProps(
  conf: string | Record<string, any> | undefined | null,
  fields: string[] | any[] | undefined | null,
): RuntimeProps {
  let option: Record<string, any> = {};
  try {
    if (conf) {
      const decoded = decodeConf(conf as any);
      option = decoded && typeof decoded === 'object' ? decoded : {};
    }
  } catch (e) {
    option = {};
  }

  const list = Array.isArray(fields) ? fields : [];
  const valid: any[] = [];
  let invalidCount = 0;
  list.forEach((item) => {
    if (item == null || item === '') {
      invalidCount += 1;
      return;
    }
    // 既支持存储形态（每个 rule 一个 JSON 字符串），也支持已解析的规则对象（预览/设计器内部）
    if (typeof item === 'object') {
      valid.push(item);
      return;
    }
    try {
      const decoded = decodeFields([item]);
      if (decoded && decoded.length && decoded[0] != null) {
        valid.push(decoded[0]);
      } else {
        invalidCount += 1;
      }
    } catch (e) {
      invalidCount += 1;
    }
  });

  return { option, rule: valid, invalidCount };
}
