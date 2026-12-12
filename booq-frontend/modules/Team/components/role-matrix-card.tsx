import { Card } from "@/components/card/card";
import { Icon } from "@/components/icon/icon";
import { MATRIX_ROLES, ROLE_MATRIX } from "@/modules/Team/utils/constant";

export function RoleMatrixCard() {
  return (
    <Card>
      <h2 className="text-[15px] font-bold">What each role can do</h2>
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-xs text-t3">
            <th className="py-2 text-left font-medium" />
            {MATRIX_ROLES.map((role) => (
              <th
                key={role}
                className="font-medium"
              >
                {role}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROLE_MATRIX.map(([permission, ...allowed]) => (
            <tr
              key={permission}
              className="border-t border-white/5"
            >
              <td className="py-2">{permission}</td>
              {allowed.map((ok, i) => (
                <td
                  key={i}
                  className="text-center"
                >
                  {ok ? (
                    <Icon
                      name="check"
                      size={15}
                      className="inline text-green"
                    />
                  ) : (
                    <span className="text-t3">–</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
