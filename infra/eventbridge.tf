resource "aws_iam_role" "scheduler_invoke" {
  name = "${var.project_name}-scheduler-invoke"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "scheduler.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "scheduler_invoke_lambda" {
  name = "${var.project_name}-scheduler-invoke-lambda"
  role = aws_iam_role.scheduler_invoke.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "lambda:InvokeFunction"
      Resource = aws_lambda_function.daily_notifier.arn
    }]
  })
}

# JST 0:00 = UTC 15:00（前日）。EventBridge SchedulerのcronはUTC基準。
resource "aws_scheduler_schedule" "daily_notifier" {
  name       = "${var.project_name}-daily-notifier"
  group_name = "default"

  flexible_time_window {
    mode = "OFF"
  }

  schedule_expression          = "cron(0 15 * * ? *)"
  schedule_expression_timezone = "UTC"

  target {
    arn      = aws_lambda_function.daily_notifier.arn
    role_arn = aws_iam_role.scheduler_invoke.arn

    # 重複送信防止のため、EventBridge側の自動リトライは無効化する
    # （詳細設計書 6.3・6.4章参照。冪等性チェックはアプリ側のSendLogs参照で担保）
    retry_policy {
      maximum_retry_attempts = 0
    }
  }
}
