

package com.taskmanager;

import com.taskmanager.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(AppProperties.class)
public class TaskmanagerBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(TaskmanagerBackendApplication.class, args);
	}

}
