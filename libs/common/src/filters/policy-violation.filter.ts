import { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { PolicyViolationException } from '../exceptions/policy-violation.exception';

export class PolicyViolationFilter implements ExceptionFilter {
  catch(exception: PolicyViolationException, host: ArgumentsHost) {
    const httpContext = host.switchToHttp();
    const response = httpContext.getResponse();
    return response.status(403).json({
      statusCode: 403,
      message: exception.message,
      data: null,
    });
  }
}
