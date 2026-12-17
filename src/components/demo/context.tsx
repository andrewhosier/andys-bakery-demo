import * as React from "react";
import { yext, resp } from "./api";

type Ctx = {
  entity: any | null;
  entityError?: string;
  reloadEntity: () => void;
  config: { accountId: string; entityId: string; hasKey: boolean; passcodeRequired: boolean } | null;
  go: (section: string) => void;
};

const DemoCtx = React.createContext<Ctx>({ entity: null, reloadEntity: () => {}, config: null, go: () => {} });
export const useDemo = () => React.useContext(DemoCtx);

export function DemoProvider({ go, children }: { go: (s: string) => void; children: React.ReactNode }) {
  const [entity, setEntity] = React.useState<any | null>(null);
  const [entityError, setEntityError] = React.useState<string>();
  const [config, setConfig] = React.useState<Ctx["config"]>(null);

  const reloadEntity = React.useCallback(() => {
    yext("entity.get").then((r) => {
      if (r.ok) {
        setEntity(resp(r));
        setEntityError(undefined);
      } else setEntityError(r.error);
    });
  }, []);

  React.useEffect(() => {
    yext("config").then((r) => r.ok && setConfig(r.data));
    reloadEntity();
  }, [reloadEntity]);

  return <DemoCtx.Provider value={{ entity, entityError, reloadEntity, config, go }}>{children}</DemoCtx.Provider>;
}
