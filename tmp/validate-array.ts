import "reflect-metadata";
import { validate } from "class-validator";
import { plainToInstance } from "class-transformer";
import { IsArray, IsOptional, IsString } from "class-validator";

class D {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  approvers?: string[];
}

(async () => {
  const obj = plainToInstance(D, { approvers: ["uuid-user-1"] });
  const errors = await validate(obj);
  console.log(JSON.stringify(errors, null, 2));
})();
